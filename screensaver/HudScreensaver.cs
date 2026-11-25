// HUD Studio screensaver for Windows (.scr).
//
// A screensaver is an .exe that Windows starts with /s (run), /p <hwnd>
// (the small preview in Settings) or /c (Settings button). This one:
//   /s  serves the studio's app folder on 127.0.0.1 (a tiny static server,
//       so ES modules load), opens ambient.html full screen in Edge (kiosk),
//       and closes everything on the first mouse move, click or key.
//   /c  lets you paste a Wallpaper link from the studio; its settings
//       (template, dialect, content) are saved next to the .scr.
//   /p  draws nothing (Windows shows a blank preview).
// Build with build.ps1 (uses the C# compiler that ships with Windows).

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

static class HudScreensaver
{
    [StructLayout(LayoutKind.Sequential)] struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out Point p);

    static string Here { get { return Path.GetDirectoryName(Process.GetCurrentProcess().MainModule.FileName); } }
    static string ConfigPath { get { return Path.Combine(Here, "hud-screensaver.txt"); } }

    [STAThread]
    static void Main(string[] args)
    {
        string mode = args.Length > 0 ? args[0].ToLowerInvariant().Trim() : "/c";
        // for testing (/x-serve): only the file server, its port written to serve-port.txt, for 20 s
        if (mode == "/x-serve")
        {
            var l = new TcpListener(IPAddress.Loopback, 0); l.Start();
            File.WriteAllText(Path.Combine(Here, "serve-port.txt"), ((IPEndPoint)l.LocalEndpoint).Port.ToString());
            new Thread(() => Serve(l, FindRoot())) { IsBackground = true }.Start();
            Thread.Sleep(20000);
            return;
        }
        // for testing (/x-link): write the embedded link to link-test.txt
        if (mode == "/x-link") { File.WriteAllText(Path.Combine(Here, "link-test.txt"), EmbeddedLink() ?? "(none)"); return; }
        if (mode.StartsWith("/p")) return;
        if (mode.StartsWith("/c")) { Configure(); return; }
        if (mode.StartsWith("/s")) Run();
    }

    // The app folder: next to the .scr (app\ambient.html), or up the tree
    // from it (the repo layout), or the path saved in the config.
    static string FindRoot()
    {
        string saved = ReadConfig("root");
        if (saved != null && File.Exists(Path.Combine(saved, "ambient.html"))) return saved;
        for (var d = new DirectoryInfo(Here); d != null; d = d.Parent)
        {
            string a = Path.Combine(d.FullName, "app");
            if (File.Exists(Path.Combine(a, "ambient.html"))) return a;
            if (File.Exists(Path.Combine(d.FullName, "ambient.html"))) return d.FullName;
        }
        return null;
    }

    static string ReadConfig(string key)
    {
        if (!File.Exists(ConfigPath)) return null;
        foreach (var line in File.ReadAllLines(ConfigPath))
        {
            int i = line.IndexOf('=');
            if (i > 0 && line.Substring(0, i).Trim() == key) return line.Substring(i + 1).Trim();
        }
        return null;
    }

    static void Run()
    {
        // Which screen: a link pasted in Settings (hud-screensaver.txt), else
        // the link the studio appended to this file when it was downloaded.
        string saved = ReadConfig("link"), embedded = EmbeddedLink();
        string url = null;
        TcpListener listener = null;
        if (saved == null && embedded != null && !IsLocal(embedded)) url = embedded; // the hosted studio
        else
        {
            // play from the app folder next to this file, through a tiny local server
            string root = FindRoot();
            string tail = saved ?? (embedded != null ? TailOf(embedded) : "");
            if (root != null)
            {
                listener = new TcpListener(IPAddress.Loopback, 0);
                listener.Start();
                int port = ((IPEndPoint)listener.LocalEndpoint).Port;
                var l = listener;
                new Thread(() => Serve(l, root)) { IsBackground = true }.Start();
                url = "http://127.0.0.1:" + port + "/ambient.html" + tail;
            }
            else if (embedded != null) url = embedded; // a studio running on this computer
            else { MessageBox.Show("HUD Studio's app folder wasn't found. Keep the .scr inside the HUD Studio folder, or set root= in hud-screensaver.txt.", "HUD Studio screensaver"); return; }
        }
        string profile = Path.Combine(Path.GetTempPath(), "hud-screensaver-profile");
        string browser = FindBrowser();
        if (browser == null) { MessageBox.Show("Microsoft Edge or Google Chrome is needed to show the screensaver.", "HUD Studio screensaver"); return; }
        var psi = new ProcessStartInfo(browser,
            "--kiosk \"" + url + "\" --edge-kiosk-type=fullscreen --no-first-run --no-default-browser-check --disable-features=Translate " +
            "--autoplay-policy=no-user-gesture-required --user-data-dir=\"" + profile + "\"") { UseShellExecute = false };
        var proc = Process.Start(psi);

        // Close on input: anything after a short grace period, or a real
        // mouse move (a few pixels, so a jittery mouse doesn't end it)
        Thread.Sleep(1500);
        var info = new LASTINPUTINFO { cbSize = (uint)Marshal.SizeOf(typeof(LASTINPUTINFO)) };
        GetLastInputInfo(ref info);
        uint start = info.dwTime;
        Point p0; GetCursorPos(out p0);
        Point last = p0;
        while (!proc.HasExited)
        {
            Thread.Sleep(150);
            GetLastInputInfo(ref info);
            Point p; GetCursorPos(out p);
            if (info.dwTime != start)
            {
                // input with the cursor standing still is a key or a click
                if (p == last) break;
                // a real mouse move, not jitter
                if (Math.Abs(p.X - p0.X) + Math.Abs(p.Y - p0.Y) > 8) break;
                start = info.dwTime;
            }
            last = p;
        }
        Kill(proc);
        if (listener != null) listener.Stop();
    }

    // The studio appends "#HUDSTUDIO-LINK#<url>#END#" to this file
    static string EmbeddedLink()
    {
        try
        {
            byte[] b = File.ReadAllBytes(Process.GetCurrentProcess().MainModule.FileName);
            int from = Math.Max(0, b.Length - 65536);
            string s = Encoding.UTF8.GetString(b, from, b.Length - from);
            int a = s.LastIndexOf("#HUDSTUDIO-LINK#", StringComparison.Ordinal);
            if (a < 0) return null;
            a += "#HUDSTUDIO-LINK#".Length;
            int e = s.IndexOf("#END#", a, StringComparison.Ordinal);
            string link = e > a ? s.Substring(a, e - a).Trim() : null;
            return link != null && (link.StartsWith("http://") || link.StartsWith("https://")) ? link : null;
        }
        catch { return null; }
    }
    static bool IsLocal(string link)
    {
        Uri u; if (!Uri.TryCreate(link, UriKind.Absolute, out u)) return true;
        return u.IsLoopback;
    }
    static string TailOf(string link)
    {
        int a = link.IndexOf("ambient.html", StringComparison.OrdinalIgnoreCase);
        return a >= 0 ? link.Substring(a + "ambient.html".Length) : "";
    }

    static void Kill(Process proc)
    {
        try
        {
            var tk = new ProcessStartInfo("taskkill", "/T /F /PID " + proc.Id) { CreateNoWindow = true, UseShellExecute = false };
            Process.Start(tk).WaitForExit(3000);
        }
        catch { }
    }

    static string FindBrowser()
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string la = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] tries = {
            Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"), Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe"),
            Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"),
            Path.Combine(la, @"Google\Chrome\Application\chrome.exe"),
        };
        foreach (var t in tries) if (File.Exists(t)) return t;
        return null;
    }

    // ---- a minimal static file server: GET only, files under root only
    static void Serve(TcpListener listener, string root)
    {
        string full = Path.GetFullPath(root);
        while (true)
        {
            TcpClient client;
            try { client = listener.AcceptTcpClient(); } catch { return; }
            ThreadPool.QueueUserWorkItem(_ => Handle(client, full));
        }
    }

    static void Handle(TcpClient client, string root)
    {
        using (client)
        using (var stream = client.GetStream())
        {
            try
            {
                var reader = new StreamReader(stream, Encoding.ASCII);
                string first = reader.ReadLine();
                if (first == null) return;
                string line; while (!string.IsNullOrEmpty(line = reader.ReadLine())) { }
                string[] parts = first.Split(' ');
                string path = parts.Length > 1 ? parts[1] : "/";
                int q = path.IndexOf('?'); if (q >= 0) path = path.Substring(0, q);
                path = Uri.UnescapeDataString(path).TrimStart('/');
                if (path.Length == 0) path = "ambient.html";
                string file = Path.GetFullPath(Path.Combine(root, path.Replace('/', Path.DirectorySeparatorChar)));
                if (!file.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(file)) { Send(stream, "404 Not Found", "text/plain", Encoding.ASCII.GetBytes("not found")); return; }
                Send(stream, "200 OK", Mime(file), File.ReadAllBytes(file));
            }
            catch { }
        }
    }

    static void Send(Stream s, string status, string type, byte[] body)
    {
        string head = "HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n";
        byte[] h = Encoding.ASCII.GetBytes(head);
        s.Write(h, 0, h.Length); s.Write(body, 0, body.Length);
    }

    static string Mime(string f)
    {
        switch (Path.GetExtension(f).ToLowerInvariant())
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": case ".mjs": return "text/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".json": return "application/json";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".svg": return "image/svg+xml";
            case ".woff2": return "font/woff2";
            case ".wasm": return "application/wasm";
            case ".bin": return "application/octet-stream";
            default: return "application/octet-stream";
        }
    }

    // ---- Settings: paste a Wallpaper link from the studio
    static void Configure()
    {
        var f = new Form { Text = "HUD Studio screensaver", Width = 620, Height = 230, FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen };
        var lbl = new Label { Left = 16, Top = 16, Width = 570, Height = 48, Text = "In HUD Studio, set up the screen you want, click \"Wallpaper and OBS\", copy the link and paste it here. Leave it empty for the default screen." };
        var box = new TextBox { Left = 16, Top = 70, Width = 570 };
        string saved = ReadConfig("link");
        if (!string.IsNullOrEmpty(saved)) box.Text = "ambient.html" + saved;
        var ok = new Button { Text = "Save", Left = 410, Top = 120, Width = 80, DialogResult = DialogResult.OK };
        var cancel = new Button { Text = "Cancel", Left = 506, Top = 120, Width = 80, DialogResult = DialogResult.Cancel };
        f.Controls.AddRange(new Control[] { lbl, box, ok, cancel });
        f.AcceptButton = ok; f.CancelButton = cancel;
        if (f.ShowDialog() != DialogResult.OK) return;
        string link = box.Text.Trim();
        int a = link.IndexOf("ambient.html", StringComparison.OrdinalIgnoreCase);
        string tail = a >= 0 ? link.Substring(a + "ambient.html".Length) : (link.StartsWith("?") || link.StartsWith("#") ? link : "");
        string root = ReadConfig("root");
        File.WriteAllText(ConfigPath, "link=" + tail + Environment.NewLine + (root != null ? "root=" + root + Environment.NewLine : ""));
    }
}

"""Dev server for HUD Studio: static files with caching off, so edits to
ES modules always reach the browser. Usage: python tools/serve.py PORT DIR"""
import http.server, sys, functools

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, *a):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5179
root = sys.argv[2] if len(sys.argv) > 2 else "app"
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(NoCache, directory=root)).serve_forever()

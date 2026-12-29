"""Shows the site at http://localhost:4178 for previewing: python3 serve.py

The bare address leads to the site, which lives in site/. Every answer tells the browser not to
keep a copy, so a plain reload always shows the files as they are now. Without that a browser can
pair a new page with a stylesheet it saved earlier."""
import functools
import http.server
import os


class Fresh(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] in ('/', '/index.html'):
            self.send_response(302)
            self.send_header('Location', '/site/')
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


here = os.path.dirname(os.path.abspath(__file__))
http.server.test(HandlerClass=functools.partial(Fresh, directory=here), port=4178)

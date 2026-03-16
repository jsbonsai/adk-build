#!/usr/bin/env python3
"""
Simple HTTP server to serve the frontend on port 42068
"""
import http.server
import socketserver
import os

PORT = 42068
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class MyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)
    
    def end_headers(self):
        # Add CORS headers to allow frontend to call the API
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()
    
    def do_GET(self):
        # Serve frontend.html as the default page
        if self.path == '/':
            self.path = '/frontend.html'
        return super().do_GET()

with socketserver.TCPServer(("", PORT), MyHTTPRequestHandler) as httpd:
    print(f"🌐 Frontend server running at http://localhost:{PORT}")
    print(f"📁 Serving files from: {DIRECTORY}")
    print(f"🔗 Open http://localhost:{PORT} in your browser")
    print(f"⚡ API backend should be running on port 42069")
    print("\nPress Ctrl+C to stop the server")
    httpd.serve_forever()
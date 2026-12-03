"""The localhost lock: only the app itself may use the backend.

The backend is a small web server on this computer. Any web page open in
a browser can send requests to it, so without this lock a site you merely
visit could create a campaign, delete a profile or spend your OpenAI key.

Three checks, on every request, before any route runs:

  Host     which address the request was sent to. Only localhost /
           127.0.0.1 is answered: that stops "DNS rebinding", a trick
           where a site's own name is made to point at your computer.
  Origin   which page sent it, stamped by the browser (a page can't fake
           it). Only the app's own page is let through: Vite's
           localhost:5173 in development, the backend's own address in the
           desktop app. A request from https://example.com is refused.
  Sec-Fetch-Site
           a picture or script tag on another site sends no Origin, but
           the browser still says "cross-site": refused too.

Programs on this computer (curl, Python scripts) send no Origin and are let
through: they could read your files directly anyway.

Refused requests get a 403 ("forbidden") and never reach a route.
"""

from urllib.parse import urlsplit

from starlette.responses import JSONResponse

from app import paths

LOCAL_NAMES = {"localhost", "127.0.0.1", "::1"}
DEV_PAGE_PORT = 5173  # Vite (npm run dev); only in development


def _name(host_header: str) -> str | None:
    """'localhost:8000' → 'localhost', '[::1]:8000' → '::1'."""
    try:
        return urlsplit(f"//{host_header}").hostname
    except ValueError:
        return None


def _origin_ok(origin: str, own_port: int | None) -> bool:
    try:
        url = urlsplit(origin)
        port = url.port
    except ValueError:
        return False
    if url.scheme != "http" or url.hostname not in LOCAL_NAMES:
        return False
    ports = {own_port} if paths.DESKTOP else {own_port, DEV_PAGE_PORT}
    return port in ports


def why_refused(headers: dict[str, str], own_port: int | None) -> str | None:
    """None when the request may go on, else the reason it's refused."""
    if _name(headers.get("host", "")) not in LOCAL_NAMES:
        return "This server only answers requests sent to localhost"
    origin = headers.get("origin")
    if origin is not None:
        if not _origin_ok(origin, own_port):
            return "Requests from other sites aren't allowed"
    elif headers.get("sec-fetch-site") == "cross-site":
        return "Requests from other sites aren't allowed"
    return None


class LocalOnly:
    """The lock as ASGI middleware: it looks at the request's headers and
    either answers 403 itself or hands the request on untouched (so the
    assistant's streamed answers still stream)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        server = scope.get("server")
        problem = why_refused(headers, server[1] if server else None)
        if problem:
            await JSONResponse({"detail": problem}, status_code=403)(scope, receive, send)
            return
        await self.app(scope, receive, send)

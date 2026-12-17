#!/usr/bin/env python3
"""Download authorized exports; run locally, never commit raw feeds or credentials."""
import argparse, json, os, sys, time
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError

TOKEN = "https://customer.auth.lemanapro.ru/realms/b2b/protocol/openid-connect/token"
PRODUCTS = "https://api.lemanapro.ru/b2bintegration-products/v1/products"
FEEDS = "https://api.advcake.com/common-feeds"

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def request(url, headers=None, data=None, max_bytes=200_000_000):
    if urlsplit(url).scheme != "https":
        raise ValueError("HTTPS required")
    req = Request(url, headers=headers or {}, data=data)
    # Do not forward credentials to redirects; use approved final feed URL.
    with build_opener(NoRedirect()).open(req, timeout=60) as response:
        raw = response.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise ValueError("Response exceeds size limit")
    return raw

def secret(name):
    value = os.environ.get(name)
    if not value:
        raise ValueError("Missing environment variable " + name)
    return value

def token():
    payload = urlencode({"grant_type": "client_credentials",
                         "client_id": secret("LEMANA_CLIENT_ID"),
                         "client_secret": secret("LEMANA_CLIENT_SECRET")}).encode()
    return json.loads(request(TOKEN, {"Content-Type": "application/x-www-form-urlencoded"}, payload))["access_token"]

def lemana(args):
    access = token()
    products = []
    for page in range(args.start_page, args.start_page + args.pages):
        query = urlencode({"regionId": args.region_id, "page": page, "perPage": args.per_page})
        try:
            result = json.loads(request(PRODUCTS + "?" + query, {"Authorization": "Bearer " + access}))
        except HTTPError as e:
            if e.code != 401:
                raise
            access = token()
            result = json.loads(request(PRODUCTS + "?" + query, {"Authorization": "Bearer " + access}))
        batch = result["products"]
        if not isinstance(batch, list):
            raise ValueError("Unexpected products response")
        products.extend(batch)
        paging = result.get("paging", {})
        total = paging.get("totalCount")
        if not batch or (isinstance(total, int) and page * args.per_page >= total):
            break
        time.sleep(1)
    return json.dumps({"products": products}, ensure_ascii=False, indent=2).encode()

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--authorized", action="store_true", help="Confirm approved access and intended use")
    p.add_argument("--output", required=True, type=Path)
    sub = p.add_subparsers(dest="source", required=True)
    l = sub.add_parser("lemana")
    l.add_argument("--region-id", required=True, type=int)
    l.add_argument("--start-page", type=int, default=1)
    l.add_argument("--pages", type=int, default=1)
    l.add_argument("--per-page", type=int, default=100)
    h = sub.add_parser("hoff-list")
    h.add_argument("--offer-id", required=True, type=int)
    h.add_argument("--offset", type=int, default=0)
    h.add_argument("--limit", type=int, default=20)
    sub.add_parser("hoff-feed")
    args = p.parse_args()
    if not args.authorized:
        p.error("Permission required")
    if args.output.exists() or "catalog" in args.output.resolve().parts:
        p.error("Use a new private staging path outside catalog")
    try:
        if args.source == "lemana":
            if not (1 <= args.region_id <= 9999 and 1 <= args.per_page <= 1500 and 1 <= args.pages <= 100 and args.start_page >= 1):
                p.error("Invalid paging or region")
            raw = lemana(args)
        elif args.source == "hoff-list":
            if args.offer_id <= 0 or args.offset < 0 or not 1 <= args.limit <= 100:
                p.error("Invalid offer or paging")
            query = urlencode({"pass": secret("ADVCAKE_API_KEY"), "offer_id": args.offer_id,
                               "offset": args.offset, "limit": args.limit})
            raw = request(FEEDS + "?" + query, {"Accept": "application/json"})
        else:
            raw = request(secret("HOFF_FEED_URL"))
        # Exclusive, owner-only file; URL/key can be present in raw feed list.
        fd = os.open(args.output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, "wb") as f:
            f.write(raw)
        print("Private export saved; bytes:", len(raw))
    except HTTPError as e:
        print("Download stopped; HTTP", e.code, file=sys.stderr)
        return 2
    except (URLError, ValueError, KeyError, OSError):
        # No traceback, signed URL or credentials in logs.
        print("Download stopped; check authorization, path, connection and response format", file=sys.stderr)
        return 2
    return 0

if __name__ == "__main__":
    sys.exit(main())

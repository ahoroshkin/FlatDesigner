import http.client
import json
import threading
import unittest
from http.server import ThreadingHTTPServer
from unittest.mock import patch
from local_server import Handler, HOST, ORIGIN, ROOT


class LocalServerTests(unittest.TestCase):
    def test_same_origin_and_snapshot(self):
        with ThreadingHTTPServer(("127.0.0.1",0),Handler) as server:
            thread=threading.Thread(target=server.serve_forever)
            thread.start()
            try:
                def post(origin):
                    scene=json.loads((ROOT/"results/scene.json").read_text())
                    body=json.dumps({"snapshot":"a"*64,"scene":scene,
                                     "model":"Gemini 3.1 Flash Lite","wishes":"Тест"})
                    with_connection=http.client.HTTPConnection("127.0.0.1",server.server_port)
                    try:
                        with_connection.request("POST","/ai-layout/generate",body,
                            {"Content-Type":"application/json","Host":HOST,"Origin":origin})
                        response=with_connection.getresponse()
                        return response.status,json.loads(response.read())
                    finally:
                        with_connection.close()
                with patch("local_server.run",return_value=[]):
                    self.assertEqual(post("https://example.com")[0],403)
                    status,data=post(ORIGIN)
                    self.assertEqual(status,200)
                    self.assertEqual(data["snapshot"],"a"*64)
                    self.assertEqual(data["items"],[])
            finally:
                server.shutdown()
                thread.join()

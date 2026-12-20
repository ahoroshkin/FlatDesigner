import local_server
def fake(send,scene,wishes,**kwargs):
 c=next(c for c in scene['catalog'] if c['t']=='wc')
 return [dict(type='wc',room='R1',id='fixture',x=2000,y=2000,w=c['w'],d=c['d'],h=c['h'],mount=0,ang=0)]
# The fixture replaces only the Gemini runner.
class Fixture(local_server.Handler):
 def send_data(self,status,data,mime="application/json"):
  if mime.startswith("text/html"):
   data=data.replace(b'window.__aiLayoutEditor={',b'window.__obmTest={S,newProject,undo};window.__aiLayoutEditor={')
  super().send_data(status,data,mime)
if __name__=="__main__":
 local_server.run=fake
 local_server.ThreadingHTTPServer(('127.0.0.1',8764),Fixture).serve_forever()

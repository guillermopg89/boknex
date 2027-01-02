package app.boknex.android;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.*;
import java.net.URL;
import java.security.*;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;

public final class Main extends Activity {
 static final String LOCAL="https://appassets.androidplatform.net/";
 static final String BASE="https://guillermopg89.github.io/boknex/catalogo/";
 static final String READER=BASE+"files/439620c64861f719a562bfd2b4d80d720849e2d875f1d899f0a879a857eaf07e/Boknex-Reader-1.0.2.html";
 private WebView page;
 private final Gateway bridge=new Gateway();
 private volatile boolean closed;
 @Override public void onCreate(Bundle bundle){
  super.onCreate(bundle);
  File[] old=getCacheDir().listFiles((dir,n)->n.startsWith("download-")&&n.endsWith(".part"));
  if(old!=null)for(File f:old)f.delete();
  NativeDelta.prunePartial(new File(getCacheDir(),"delta-bases"));
  WebView.setWebContentsDebuggingEnabled(false);
  page=new WebView(this);
  page.setBackgroundColor(0xff0b1118);
  getWindow().getDecorView().setBackgroundColor(0xff0b1118);
  android.widget.FrameLayout layout=new android.widget.FrameLayout(this);
  layout.addView(page);setContentView(layout);
  layout.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(0,i.getSystemWindowInsetTop(),0,i.getSystemWindowInsetBottom());return i.consumeSystemWindowInsets();});
  WebSettings s=page.getSettings();
  s.setAllowContentAccess(false);s.setAllowFileAccess(false);s.setDomStorageEnabled(true);
  s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  s.setSupportMultipleWindows(false);s.setJavaScriptCanOpenWindowsAutomatically(false);
  CookieManager.getInstance().setAcceptCookie(false);
  page.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
   private WebResourceResponse deny(){return new WebResourceResponse("text/plain","utf-8",403,"Blocked",Collections.emptyMap(),null);}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){
    String u=r.getUrl().toString();
    boolean host=u.matches("https://[a-z0-9]{52}[.]sia[.]host(?::[0-9]{1,5})?/.*");
    if(!r.isForMainFrame()&&(u.startsWith("https://sia.storage/")||host)&&
       ("GET".equals(r.getMethod())||"POST".equals(r.getMethod())||"OPTIONS".equals(r.getMethod())))return null;
    if(!"GET".equals(r.getMethod()))return deny();
    if(!u.startsWith(LOCAL))return deny();
    String f=u.substring(LOCAL.length());
    if(!r.isForMainFrame()&&f.startsWith("icon/")){
     String pkg=bridge.knownPackage(Uri.decode(f.substring(5)));
     if(pkg==null)return deny();
     try{
      android.graphics.drawable.Drawable icon=getPackageManager().getApplicationIcon(pkg);
      android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(96,96,android.graphics.Bitmap.Config.ARGB_8888);
      icon.setBounds(0,0,96,96);
      icon.draw(new android.graphics.Canvas(image));
      ByteArrayOutputStream bytes=new ByteArrayOutputStream();
      image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,bytes);
      image.recycle();
      return new WebResourceResponse("image/png",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(bytes.toByteArray()));
     }catch(Exception e){return deny();}
    }
    if(r.isForMainFrame()?!f.equals("index.html"):!f.matches("vendor/(dist/(index|chunk-KE73LO5C)[.]js|wasm/sia_storage_wasm([.]js|_bg[.]wasm))")&&!f.equals("built-on-sia.png")&&!f.equals("trinab.png")&&!f.matches("trinab-(en|es)-(home|answer|training)[.]png")&&!f.matches("(client|beta|discover|self-update|build-info|store|download|language|pending|manifest|listings|blocks|transfer|following|offline|sia-channel|package-check|sia-index|sdk|reader-route|activity|download-progress|sia|native-delta|binary-offer-verify|extra|release-info|gallery)[.]mjs"))return deny();
    Map<String,String> headers=new HashMap<>();
    headers.put("Content-Security-Policy","default-src 'none'; img-src 'self'; script-src 'self' blob: 'wasm-unsafe-eval'; style-src 'unsafe-inline'; connect-src 'self' https://sia.storage https://*.sia.host:* wss://*.sia.host:* wss://sia.storage; frame-src 'none'; form-action 'none'; base-uri 'none'");
    headers.put("X-Content-Type-Options","nosniff");headers.put("Cache-Control","no-store");headers.put("Referrer-Policy","no-referrer");
    try{return new WebResourceResponse(r.isForMainFrame()?"text/html":f.endsWith(".wasm")?"application/wasm":f.endsWith(".png")?"image/png":"text/javascript",(f.endsWith(".png")||f.endsWith(".wasm"))?null:"UTF-8",200,"OK",headers,getAssets().open(f));}catch(Exception e){return deny();}
   }
  });
  page.setWebChromeClient(new WebChromeClient());
  page.addJavascriptInterface(bridge,"PrivateStage");s.setJavaScriptEnabled(true);
  page.loadUrl(LOCAL+"index.html");
 }
 public final class Gateway {
  private volatile boolean active;
  private volatile File staged;
  private volatile long expiry,expectedLength;
  private volatile String expectedDigest;
  private boolean waitingForDestination;
  private boolean savingApk;
  private String basePin,baseProject;private long baseSequence;
  private DeltaRequest delta;
  private final class DeltaRequest {
   File base;long baseSize,targetSize;String baseHash,targetHash;
   DeltaRequest(File file,long bs,String bh,long ts,String th){base=file;baseSize=bs;baseHash=bh;targetSize=ts;targetHash=th;}
  }
  private File baseDir(){return new File(getCacheDir(),"delta-bases");}
  private void resetDelta(){basePin=baseProject=null;baseSequence=0;delta=null;}
  @JavascriptInterface public void shareInstaller(){
   runOnUiThread(()->{
    if(closed||isFinishing()||!hasWindowFocus()||! (LOCAL+"index.html").equals(page.getUrl()))return;
    Intent send=new Intent(Intent.ACTION_SEND).setType(InstallerProvider.TYPE);
    send.putExtra(Intent.EXTRA_STREAM,InstallerProvider.APK);
    send.setClipData(android.content.ClipData.newRawUri("Boknex.apk",InstallerProvider.APK));
    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    try{startActivity(Intent.createChooser(send,"Boknex.apk"));}
    catch(RuntimeException e){page.evaluateJavascript("window.shareUnavailable()",null);}
   });
  }
  @JavascriptInterface public String savedApps(){return SavedApps.entries(Main.this);}
  @JavascriptInterface public synchronized void clearSavedApps(){SavedApps.clear(Main.this);if(!active)NativeDelta.clear(baseDir());}
  private boolean isSiaPage(String url){
   String prefix=BASE+"reader-sia.html?app=";
   if(!url.startsWith(prefix))return false;
   String id=Uri.decode(url.substring(prefix.length()));
   return id.matches("[a-zA-Z0-9][a-zA-Z0-9-]*/[a-zA-Z0-9][a-zA-Z0-9_-]*|[a-zA-Z][a-zA-Z0-9_]*([.][a-zA-Z][a-zA-Z0-9_]*)+")&&url.equals(prefix+Uri.encode(id));
  }
  private String knownPackage(String id){
   if(id==null)return null;
   if(id.startsWith("saved:")){
    String pkg=id.substring(6);
    return SavedApps.installed(Main.this,pkg)!=null?pkg:null;
   }
   switch(id){
    case "com.guillermo.trinab": return id;
    default: return null;
   }
  }
  @JavascriptInterface public boolean openApp(String id){
   String pkg=knownPackage(id);
   if(pkg==null)return false;
   try{
    Intent launch=getPackageManager().getLaunchIntentForPackage(pkg);
    if(launch==null)return false;
    startActivity(launch);return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public String localVersion(String id){
   String pkg=knownPackage(id);
   if(pkg==null)return "";
   try{return getPackageManager().getPackageInfo(pkg,0).versionName;}catch(Exception e){return "";}
  }
  @JavascriptInterface public boolean localUpdateEligible(String id,long targetCode,String expectedCertificate){
   // Only the bundled beta is eligible; do not enumerate arbitrary installed apps.
   if(!"com.guillermo.trinab".equals(id)||targetCode<=0||expectedCertificate==null||!expectedCertificate.matches("[a-f0-9]{64}"))return false;
   try{
    android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(id,android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES);
    if(info.getLongVersionCode()>=targetCode||info.signingInfo==null)return false;
    android.content.pm.Signature[] certs=info.signingInfo.getApkContentsSigners();
    if(certs==null||certs.length!=1)return false;
    StringBuilder digest=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(certs[0].toByteArray()))digest.append(String.format(Locale.ROOT,"%02x",b&255));
    return expectedCertificate.equals(digest.toString());
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public String localName(String id){
   String pkg=knownPackage(id);
   if(pkg==null)return "";
   try{return getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg,0)).toString();}catch(Exception e){return "";}
  }
  @JavascriptInterface public boolean openListing(String url){
   if(url==null||url.length()>240||(!url.equals(BASE+"reader-sia.html")&&!isSiaPage(url)&&!url.matches("https://play[.]google[.]com/store/apps/details[?]id=[a-zA-Z][a-zA-Z0-9_]*([.][a-zA-Z][a-zA-Z0-9_]*)+")&&!url.matches("https://github[.]com/[a-zA-Z0-9][a-zA-Z0-9-]*/[a-zA-Z0-9][a-zA-Z0-9_-]*")))return false;
   try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));return true;}catch(Exception e){return false;}
  }
  private boolean fresh(){return !closed&&System.currentTimeMillis()<expiry;}
  @JavascriptInterface public synchronized boolean receive(String name,String hash,long size,long until){
   if(active||closed||name==null||hash==null||!name.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}")||!hash.matches("[a-f0-9]{64}")||size<1||size>134217728||until<=System.currentTimeMillis())return false;
   String target=BASE+"files/"+hash+"/"+name;
   if(!target.equals(READER)&&!name.toLowerCase(Locale.ROOT).matches(".+[.](zip|tar[.]gz)"))return false;
   expiry=until;expectedLength=size;expectedDigest=hash;active=true;
   new Thread(()->transfer(target,name,hash,size)).start();return true;
  }
  private String incomingName;
  private long received;
  private MessageDigest digest;
  @JavascriptInterface public synchronized boolean startSia(String name,String hash,long size,long until){
   if(active||closed||name==null||hash==null||!name.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}")||!hash.matches("[a-f0-9]{64}")||size<1||size>134217728||until<=System.currentTimeMillis())return false;
   if(!(BASE+"files/"+hash+"/"+name).equals(READER)&&!name.toLowerCase(Locale.ROOT).matches(".+[.](zip|tar[.]gz|apk)"))return false;
   try{
    if(getCacheDir().getUsableSpace()<size+16777216)return false;
    digest=MessageDigest.getInstance("SHA-256");
    staged=File.createTempFile("download-",".part",getCacheDir());
    expiry=until;expectedLength=size;expectedDigest=hash;received=0;incomingName=name;active=true;return true;
   }catch(Exception e){return false;}
  }
  // Read only an explicitly scoped installed base (our own app or bundled TriNab beta).
  // Any split APK, mismatching sequence, or differing bytes is ineligible.
  private android.content.pm.PackageInfo installedBase(String pin,String project){
   String id=null;
   if("57ab9503ebea6c810daf8d0f9cf83d6a223644860cdb52a48fb5da768b1a80bc".equals(pin)&&"boknex-android-release".equals(project))id=getPackageName();
   if("db52525aeefa7e4119475422fa45503d9772486ce7471c36b0470784c8229ee7".equals(pin)&&"trinab-android-beta".equals(project))id="com.guillermo.trinab";
   if(id==null)return null;
   try{
    android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(id,0);
    if(info.applicationInfo==null||info.applicationInfo.sourceDir==null||info.applicationInfo.splitSourceDirs!=null&&info.applicationInfo.splitSourceDirs.length!=0)return null;
    return info;
   }catch(Exception e){return null;}
  }
  @JavascriptInterface public synchronized boolean hasDeltaBase(String pin,String project,long target){
   if(active||closed||!NativeDelta.identity(pin,project,target))return false;
   if(NativeDelta.hasOlder(baseDir(),pin,project,target))return true;
   android.content.pm.PackageInfo info=installedBase(pin,project);
   return info!=null&&info.getLongVersionCode()<target;
  }
  @JavascriptInterface public synchronized void retainSiaBase(String pin,String project,long seq){
   if(active&&incomingName!=null&&incomingName.toLowerCase(Locale.ROOT).endsWith(".apk")&&NativeDelta.size(expectedLength)&&NativeDelta.identity(pin,project,seq)){
    basePin=pin;baseProject=project;baseSequence=seq;
   }
  }
  @JavascriptInterface public synchronized boolean startSiaDelta(String pin,String project,long seq,String name,String targetHash,long targetSize,long until,long prior,String baseHash,long baseSize,String patchHash,long patchSize){
   if(active||closed||!NativeDelta.identity(pin,project,seq)||!NativeDelta.identity(pin,project,prior)||prior>=seq||name==null||!name.matches("[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}")||!name.toLowerCase(Locale.ROOT).endsWith(".apk")||targetHash==null||!targetHash.matches("[a-f0-9]{64}")||patchHash==null||!patchHash.matches("[a-f0-9]{64}")||baseHash==null||!baseHash.matches("[a-f0-9]{64}")||!NativeDelta.size(baseSize)||!NativeDelta.size(targetSize)||patchSize<88||patchSize>=targetSize||until<=System.currentTimeMillis())return false;
   if(getCacheDir().getUsableSpace()<patchSize+targetSize+16777216)return false;
   File base=NativeDelta.find(baseDir(),pin,project,prior,baseSize,baseHash);
   if(base==null){
    android.content.pm.PackageInfo info=installedBase(pin,project);
    if(info==null||info.getLongVersionCode()!=prior)return false;
    File candidate=new File(info.applicationInfo.sourceDir);
    try{if(!NativeDelta.matches(candidate,baseSize,baseHash,()->!closed&&System.currentTimeMillis()<until))return false;}catch(IOException e){return false;}
    base=candidate;
   }
   try{
    digest=MessageDigest.getInstance("SHA-256");staged=File.createTempFile("download-",".part",getCacheDir());
    expiry=until;expectedLength=patchSize;expectedDigest=patchHash;received=0;incomingName=name;active=true;
    basePin=pin;baseProject=project;baseSequence=seq;delta=new DeltaRequest(base,baseSize,baseHash,targetSize,targetHash);return true;
   }catch(Exception e){if(staged!=null)staged.delete();staged=null;resetDelta();return false;}
  }
  @JavascriptInterface public synchronized void cancelSia(){
   if(incomingName==null)return;
   incomingName=null;digest=null;active=false;resetDelta();expectedDigest=null;expectedLength=0;
   if(staged!=null)staged.delete();staged=null;
  }
  @JavascriptInterface public synchronized boolean appendSia(String part){
   if(incomingName==null)return false;
   try{
    if(!fresh()||part==null||part.length()>90000)throw new IOException();
    byte[] b=android.util.Base64.decode(part,android.util.Base64.NO_WRAP);
    if(b.length==0||received+b.length>expectedLength)throw new IOException();
    try(OutputStream out=new FileOutputStream(staged,true)){out.write(b);}
    digest.update(b);received+=b.length;return true;
   }catch(Exception e){cancelSia();return false;}
  }
  @JavascriptInterface public synchronized boolean finishSia(){
   if(incomingName==null)return false;
   StringBuilder actual=new StringBuilder();for(byte b:digest.digest())actual.append(String.format(Locale.ROOT,"%02x",b&255));
   if(!fresh()||received!=expectedLength||!expectedDigest.equals(actual.toString())){cancelSia();return false;}
   if(delta!=null){
    File target=null;
    try{
     target=File.createTempFile("download-",".part",getCacheDir());
     NativeDelta.reconstruct(delta.base,staged,target,delta.baseSize,delta.baseHash,expectedLength,expectedDigest,delta.targetSize,delta.targetHash,this::fresh);
     staged.delete();staged=target;expectedLength=delta.targetSize;expectedDigest=delta.targetHash;delta=null;
    }catch(Exception e){if(target!=null)target.delete();cancelSia();return false;}
   }
   String name=incomingName;incomingName=null;digest=null;
   chooseDestination(name);return true;
  }
  private String mimeFor(String name){
   String lower=name.toLowerCase(Locale.ROOT);
   if(lower.endsWith(".html"))return "text/html";
   if(lower.endsWith(".apk"))return "application/vnd.android.package-archive";
   if(lower.endsWith(".zip"))return "application/zip";
   if(lower.endsWith(".tar.gz"))return "application/gzip";
   return "application/octet-stream";
  }
  private void chooseDestination(String name){
   savingApk=name.toLowerCase(Locale.ROOT).endsWith(".apk");
    runOnUiThread(()->{
     if(!fresh()){complete(0);return;}
     try{waitingForDestination=true;startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mimeFor(name)).putExtra(Intent.EXTRA_TITLE,name),7);}
     catch(Exception e){complete(0);}
    });
  }
  private void transfer(String target,String name,String hash,long size){
   HttpsURLConnection c=null;
   try{
    if(getCacheDir().getUsableSpace()<size+16777216)throw new IOException();
    {
    c=(HttpsURLConnection)new URL(target).openConnection();
    c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(30000);
    c.setRequestProperty("Accept-Encoding","identity");c.setUseCaches(false);
    if(c.getResponseCode()!=200||(c.getContentLengthLong()>=0&&c.getContentLengthLong()!=size))throw new IOException();
    }
    File tmp=File.createTempFile("download-",".part",getCacheDir());staged=tmp;
    MessageDigest md=MessageDigest.getInstance("SHA-256");long n=0;
    try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(tmp)){
     byte[] b=new byte[65536];int k;while((k=in.read(b))!=-1){n+=k;if(!fresh()||n>size)throw new IOException();md.update(b,0,k);out.write(b,0,k);}
    }
    StringBuilder actual=new StringBuilder();for(byte b:md.digest())actual.append(String.format(Locale.ROOT,"%02x",b&255));
    if(n!=size||!hash.equals(actual.toString())||!fresh())throw new IOException();
    chooseDestination(name);
   }catch(Exception e){complete(0);}finally{if(c!=null)c.disconnect();}
  }
  private synchronized void complete(int code){
   if(staged!=null)staged.delete();staged=null;waitingForDestination=false;expectedDigest=null;expectedLength=0;active=false;resetDelta();
   runOnUiThread(()->{if(!closed)page.evaluateJavascript("window.saved("+code+")",null);});
  }
  synchronized void save(Uri uri){
   if(!active||!waitingForDestination)return;
   waitingForDestination=false;
   if(uri==null){complete(-1);return;}
   new Thread(()->{
    try{
     if(!fresh()||!"content".equals(uri.getScheme())||staged==null)throw new IOException();
     runOnUiThread(()->{if(!closed)page.evaluateJavascript("window.verifying()",null);});
     try(InputStream in=new FileInputStream(staged)){
      VerifiedExport.save(in,new VerifiedExport.Destination(){
       public OutputStream openWrite() throws IOException{return getContentResolver().openOutputStream(uri,"wt");}
       public InputStream openRead() throws IOException{return getContentResolver().openInputStream(uri);}
      },expectedLength,expectedDigest,Gateway.this::fresh);
     }
     if(savingApk){SavedApps.remember(Main.this,staged);if(basePin!=null)NativeDelta.remember(baseDir(),basePin,baseProject,baseSequence,staged,expectedLength,expectedDigest,Gateway.this::fresh);}
     complete(1);
    }catch(Exception e){complete(-2);}
   }).start();
  }
 }
 @Override protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==7)bridge.save(result==RESULT_OK&&data!=null?data.getData():null);
 }
 @Override protected void onDestroy(){
  closed=true;page.removeJavascriptInterface("PrivateStage");page.destroy();
  if(bridge.staged!=null)bridge.staged.delete();super.onDestroy();
 }
}

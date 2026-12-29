package app.boknex.android;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import java.io.File;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import org.json.JSONObject;

// Only retain identities of APKs saved and read back successfully.
final class SavedApps {
 private static final String PREF="saved-apk-identities";
 private static final int FLAGS=PackageManager.GET_SIGNING_CERTIFICATES;
 private static SharedPreferences prefs(Context c){return c.getSharedPreferences(PREF,0);}
 private static String certificateSet(PackageInfo info)throws Exception{
  Signature[] signatures=info.signingInfo.getApkContentsSigners();
  if(signatures==null||signatures.length==0)throw new IllegalArgumentException();
  ArrayList<String> digests=new ArrayList<>();
  for(Signature cert:signatures){
   byte[] digest=MessageDigest.getInstance("SHA-256").digest(cert.toByteArray());
   digests.add(android.util.Base64.encodeToString(digest,android.util.Base64.NO_WRAP));
  }
  Collections.sort(digests);
  return String.join(",",digests);
 }
 static synchronized void remember(Context c,File apk){
  try{
   PackageInfo info=c.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(),FLAGS);
   if(info==null||info.packageName==null||info.packageName.equals(c.getPackageName()))return;
   String id=info.packageName,certs=certificateSet(info);
   SharedPreferences p=prefs(c);
   if(p.contains(id)&&!certs.equals(p.getString(id,"")))return;
   if(!p.contains(id)&&p.getAll().size()>=100)return;
   p.edit().putString(id,certs).apply();
  }catch(Exception ignored){} // An unsupported APK must not invalidate a verified file export.
 }
 static PackageInfo installed(Context c,String id){
  try{
   String expected=prefs(c).getString(id,null);
   if(expected==null)return null;
   PackageManager pm=c.getPackageManager();
   PackageInfo current=pm.getPackageInfo(id,FLAGS);
   if(!expected.equals(certificateSet(current))||pm.getLaunchIntentForPackage(id)==null)return null;
   return current;
  }catch(Exception e){return null;}
 }
 static String entries(Context c){
  org.json.JSONArray result=new org.json.JSONArray();
  for(String id:prefs(c).getAll().keySet()){
   try{
    PackageInfo info=installed(c,id);
    if(info==null)continue;
    JSONObject row=new JSONObject();
    row.put("id",id);
    row.put("name",c.getPackageManager().getApplicationLabel(info.applicationInfo).toString());
    row.put("installed",info.versionName==null?Long.toString(info.getLongVersionCode()):info.versionName);
    result.put(row);
   }catch(Exception ignored){}
  }
  return result.toString();
 }
 static synchronized void clear(Context c){prefs(c).edit().clear().apply();}
}

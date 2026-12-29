package app.boknex.android;
import android.app.Instrumentation;
import android.content.Context;
import android.os.Bundle;
import java.io.*;
public class SavedAppsProbe extends Instrumentation {
 public void onCreate(Bundle args){start();}
 public void onStart(){
  Bundle result=new Bundle();
  Context c=getTargetContext();
  String step="empty";
  try{
   SavedApps.clear(c);
   if(!SavedApps.entries(c).equals("[]"))throw new Exception();
   File temp=new File(c.getCacheDir(),"download-test.part");
   try(FileOutputStream out=new FileOutputStream(temp)){out.write(7);}
   SavedApps.remember(c,temp);
   if(!SavedApps.entries(c).equals("[]"))throw new Exception();
   step="read APK";
   try(InputStream in=c.getAssets().open("signed.apk");FileOutputStream out=new FileOutputStream(temp)){
    byte[] b=new byte[32768];int n;while((n=in.read(b))>0)out.write(b,0,n);
   }
   SavedApps.remember(c,temp);
   String id="app.boknex.android";
   step="recognize";
   if(!c.getSharedPreferences("saved-apk-identities",0).contains(id))throw new Exception();
   step="installed match";
   if(SavedApps.installed(c,id)==null||!SavedApps.entries(c).contains(id))throw new Exception();
   step="mismatch";
   c.getSharedPreferences("saved-apk-identities",0).edit().putString(id,"different").commit();
   SavedApps.remember(c,temp);
   if(SavedApps.installed(c,id)!=null||!SavedApps.entries(c).equals("[]"))throw new Exception();
   step="clear";
   SavedApps.clear(c);SavedApps.remember(c,temp);SavedApps.clear(c);
   if(SavedApps.installed(c,id)!=null)throw new Exception();
   result.putString("result","PASS: invalid file, installed match, signer mismatch, clear");
  }catch(Exception e){result.putString("result","FAIL "+step+" "+e.getClass().getName());}
  finish(-1,result);
 }
}
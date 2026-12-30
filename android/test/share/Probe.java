package app.boknex.receipttest;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import java.io.*;
import java.security.*;
public final class Probe extends Activity {
 public void onCreate(Bundle state){
  super.onCreate(state);
  try{
   Uri u=getIntent().getParcelableExtra(Intent.EXTRA_STREAM);
   if(!Uri.parse("content://app.boknex.android.installer/Boknex.apk").equals(u))throw new Exception("URI");
   if(checkCallingOrSelfUriPermission(u,Intent.FLAG_GRANT_WRITE_URI_PERMISSION)==PackageManager.PERMISSION_GRANTED)throw new Exception("Write");
   long size;
   try(Cursor c=getContentResolver().query(u,null,null,null,null)){
    if(!c.moveToFirst()||!"Boknex.apk".equals(c.getString(c.getColumnIndexOrThrow(OpenableColumns.DISPLAY_NAME))))throw new Exception("Name");
    size=c.getLong(c.getColumnIndexOrThrow(OpenableColumns.SIZE));
   }
   MessageDigest h=MessageDigest.getInstance("SHA-256");
   long n=0;
   try(InputStream is=getContentResolver().openInputStream(u)){
    byte[] b=new byte[16384];int count;
    while((count=is.read(b))!=-1){n+=count;h.update(b,0,count);}
   }
   if(n!=size)throw new Exception("Size");
   StringBuilder digest=new StringBuilder();
   for(byte b:h.digest())digest.append(String.format("%02x",b&255));
   android.util.Log.i("BoknexLocalProof","READ_ONLY "+size+" "+digest);
  }catch(Exception e){android.util.Log.e("BoknexLocalProof","FAIL "+e.getClass().getName());}
  finish();
 }
}
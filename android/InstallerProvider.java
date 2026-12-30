package app.boknex.android;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

// Only the installed, signed base APK. Never accept a filesystem path from a caller.
public final class InstallerProvider extends ContentProvider {
 static final String TYPE="application/vnd.android.package-archive";
 static final Uri APK=Uri.parse("content://app.boknex.android.installer/Boknex.apk");
 public boolean onCreate(){return true;}
 private File installer(Uri uri){
  if(!APK.equals(uri))throw new IllegalArgumentException("Unknown item");
  return new File(getContext().getApplicationInfo().sourceDir);
 }
 public String getType(Uri uri){return APK.equals(uri)?TYPE:null;}
 public Cursor query(Uri uri,String[] columns,String selection,String[] args,String order){
  File file=installer(uri);
  if(columns==null)columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
  MatrixCursor result=new MatrixCursor(columns,1);
  MatrixCursor.RowBuilder row=result.newRow();
  for(String col:columns){
   if(OpenableColumns.DISPLAY_NAME.equals(col))row.add("Boknex.apk");
   else if(OpenableColumns.SIZE.equals(col))row.add(file.length());
   else row.add(null);
  }
  return result;
 }
 public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
  if(!"r".equals(mode))throw new FileNotFoundException("Read only");
  return ParcelFileDescriptor.open(installer(uri),ParcelFileDescriptor.MODE_READ_ONLY);
 }
 public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
 public int update(Uri uri,ContentValues v,String s,String[] args){throw new UnsupportedOperationException();}
 public int delete(Uri uri,String s,String[] args){throw new UnsupportedOperationException();}
}

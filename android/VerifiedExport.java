package app.boknex.android;
import java.io.*;
import java.security.*;
import java.util.function.BooleanSupplier;
import java.util.Locale;

final class VerifiedExport {
 interface Destination {
  OutputStream openWrite() throws IOException;
  InputStream openRead() throws IOException;
 }
 private static void fresh(BooleanSupplier valid) throws IOException {
  if(!valid.getAsBoolean())throw new IOException("Expired or canceled");
 }
 private static void stream(InputStream input,OutputStream output,long size,String hash,BooleanSupplier valid) throws IOException {
  if(input==null)throw new IOException("Unable to read destination");
  final MessageDigest digest;
  try{digest=MessageDigest.getInstance("SHA-256");}catch(NoSuchAlgorithmException e){throw new IOException(e);}
  byte[] buffer=new byte[65536];long total=0;
  while(true){
   fresh(valid);
   int n=input.read(buffer);if(n<0)break;
   if(n==0||n>size-total)throw new IOException("Unexpected length");
   fresh(valid);
   digest.update(buffer,0,n);
   if(output!=null)output.write(buffer,0,n);
   total+=n;
  }
  StringBuilder actual=new StringBuilder();
  for(byte b:digest.digest())actual.append(String.format(Locale.ROOT,"%02x",b&255));
  if(total!=size||!hash.equals(actual.toString()))throw new IOException("Verification failed");
  fresh(valid);
 }
 // The caller owns the source. Never delete or overwrite another document on error.
 static void save(InputStream source,Destination dest,long size,String hash,BooleanSupplier valid) throws IOException {
  if(source==null||size<=0||size>134217728||hash==null||!hash.matches("[0-9a-f]{64}"))throw new IOException("Invalid release");
  fresh(valid);
  try(OutputStream out=dest.openWrite()){
   if(out==null)throw new IOException("Write unavailable");
   stream(source,out,size,hash,valid);out.flush();
  }
  fresh(valid);
  try(InputStream saved=dest.openRead()){stream(saved,null,size,hash,valid);}
  fresh(valid);
 }
}

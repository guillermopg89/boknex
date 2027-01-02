package app.boknex.android;
import java.io.*;
public final class NativeBridgeProbe {
 static long n(String s){return Long.parseLong(s);}
 static void mainCheck(String[] a)throws Exception {
  if(a[0].equals("match")){
   if(!NativeDelta.matches(new File(a[1]),n(a[2]),a[3],()->true))throw new IOException("Base mismatch");
   return;
  }
  // patch BASE BASELEN BASESHA PATCH PATCHLEN PATCHSHA TARGETLEN TARGETSHA RECONSTRUCTED SAVED
  File src,save;long size;String hash;
  if(a[0].equals("patch")){
   src=new File(a[9]);save=new File(a[10]);size=n(a[7]);hash=a[8];
   NativeDelta.reconstruct(new File(a[1]),new File(a[4]),src,n(a[2]),a[3],n(a[5]),a[6],size,hash,()->true);
  }else if(a[0].equals("full")){src=new File(a[1]);size=n(a[2]);hash=a[3];save=new File(a[4]);}
  else throw new IOException("Unknown probe operation");
  try(InputStream input=new FileInputStream(src)){
   final File destination=save;
   VerifiedExport.save(input,new VerifiedExport.Destination(){
    public OutputStream openWrite()throws IOException{return new FileOutputStream(destination);}
    public InputStream openRead()throws IOException{return new FileInputStream(destination);}
   },size,hash,()->true);
  }catch(IOException e){save.delete();throw e;}
  if(!NativeDelta.matches(save,size,hash,()->true))throw new IOException("Saved digest mismatch");
 }
 public static void main(String[] args)throws Exception{mainCheck(args);System.out.println("VERIFIED");}
}

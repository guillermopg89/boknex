package app.boknex.android;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.util.*;
public class NativeDeltaTest {
 static String hash(byte[] b)throws Exception{StringBuilder out=new StringBuilder();for(byte x:MessageDigest.getInstance("SHA-256").digest(b))out.append(String.format(Locale.ROOT,"%02x",x&255));return out.toString();}
 static void expect(boolean v,String m){if(!v)throw new AssertionError(m);}
 static void le(DataOutputStream d,int x)throws IOException{d.writeInt(Integer.reverseBytes(x));}
 static byte[] unhex(String s){byte[] b=new byte[s.length()/2];for(int i=0;i<b.length;i++)b[i]=(byte)Integer.parseInt(s.substring(i*2,i*2+2),16);return b;}
 static byte[] fixture(byte[] old,byte[] next,int first)throws Exception{ByteArrayOutputStream bytes=new ByteArrayOutputStream();DataOutputStream d=new DataOutputStream(bytes);d.writeBytes("SIADELT1");le(d,old.length);le(d,next.length);d.write(unhex(hash(old)));d.write(unhex(hash(next)));le(d,first);le(d,49152);le(d,-1);le(d,16384);d.write(next,49152,16384);return bytes.toByteArray();}
 static void reject(File old,File patch,File out,long oldSize,String oldHash,long patchSize,String patchHash,long targetSize,String targetHash,boolean fresh)throws Exception{
  try{NativeDelta.reconstruct(old,patch,out,oldSize,oldHash,patchSize,patchHash,targetSize,targetHash,()->fresh);throw new AssertionError("accepted wrong patch");}catch(IOException expected){}
  expect(!out.exists(),"invalid patch must not leave output");
 }
 public static void main(String[] args)throws Exception{
  File dir=Files.createTempDirectory("boknex-native-delta-test").toFile(),old=new File(dir,"old"),patch=new File(dir,"patch"),out=new File(dir,"out");
  try{
   byte[] a=new byte[65536],b=new byte[65536];Arrays.fill(a,(byte)65);Arrays.fill(b,(byte)65);Arrays.fill(b,49152,b.length,(byte)66);
   byte[] p=fixture(a,b,0);Files.write(old.toPath(),a);Files.write(patch.toPath(),p);
   NativeDelta.reconstruct(old,patch,out,a.length,hash(a),p.length,hash(p),b.length,hash(b),()->true);expect(Arrays.equals(Files.readAllBytes(out.toPath()),b),"exact target");out.delete();
   byte[] bad=p.clone();bad[bad.length-1]^=1;Files.write(patch.toPath(),bad);reject(old,patch,out,a.length,hash(a),p.length,hash(p),b.length,hash(b),true);
   bad=fixture(a,b,a.length);Files.write(patch.toPath(),bad);reject(old,patch,out,a.length,hash(a),bad.length,hash(bad),b.length,hash(b),true);
   Files.write(patch.toPath(),p);reject(old,patch,out,a.length,hash(a),p.length,hash(p),b.length,hash(a),true);
   reject(old,patch,out,a.length,hash(a),p.length,hash(p),b.length,hash(b),false);
   Files.write(old.toPath(),b);reject(old,patch,out,a.length,hash(a),p.length,hash(p),b.length,hash(b),true);Files.write(old.toPath(),a);
   File cache=new File(dir,"cache");String pin=hash(a);
   expect(!NativeDelta.remember(cache,pin,"expired",1,old,a.length,hash(a),()->false),"expired save cannot populate cache");
   expect(NativeDelta.remember(cache,pin,"my-app",1,old,a.length,hash(a)),"cache base");
   expect(NativeDelta.find(cache,pin,"my-app",1,a.length,hash(a))!=null,"find exact base");
   expect(NativeDelta.find(cache,pin,"other-app",1,a.length,hash(a))==null,"project binding");
   expect(NativeDelta.find(cache,pin,"my-app",1,b.length,hash(b))==null,"digest binding");
   for(int i=2;i<=5;i++)expect(NativeDelta.remember(cache,pin,"app-"+i,i,old,a.length,hash(a)),"cache entry");
   expect(cache.listFiles().length<=4,"cache bounded");
   if(args.length==3){
    File realBase=new File(args[0]),realPatch=new File(args[1]),realTarget=new File(args[2]);
    byte[] rb=Files.readAllBytes(realBase.toPath()),rp=Files.readAllBytes(realPatch.toPath()),rt=Files.readAllBytes(realTarget.toPath());
    NativeDelta.reconstruct(realBase,realPatch,out,rb.length,hash(rb),rp.length,hash(rp),rt.length,hash(rt),()->true);
    expect(Arrays.equals(rt,Files.readAllBytes(out.toPath())),"exact real APK");System.out.println("Real APK "+rt.length+" bytes via "+rp.length+"-byte patch");
   }
   System.out.println("NativeDeltaTest passed");
  }finally{java.nio.file.Files.walk(dir.toPath()).sorted(java.util.Comparator.reverseOrder()).forEach(x->{try{Files.delete(x);}catch(IOException ignored){}});}
 }
}

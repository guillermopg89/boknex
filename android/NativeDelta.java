package app.boknex.android;
import java.io.*;
import java.security.*;
import java.util.*;
import java.util.function.BooleanSupplier;

// The calling bridge has already verified the signed base, patch and target packages.
// All reads are separately bound to their exact size and SHA-256, with bounded buffers.
final class NativeDelta {
 static final long LIMIT=32L*1024*1024;
 private static final long MAX_SEQUENCE=9007199254740991L;
 private static final int BUFFER=65536,MIN_BLOCK=16384,MAX_BLOCK=262144;
 private static final String VALID_FILE="[a-f0-9]{64}\\.[a-z0-9][a-z0-9-]{0,62}\\.[1-9][0-9]{0,15}\\.[a-f0-9]{64}\\.apk";
 private static boolean digestValid(String s){return s!=null&&s.matches("[a-f0-9]{64}");}
 static boolean identity(String pin,String project,long sequence){return digestValid(pin)&&project!=null&&project.matches("[a-z0-9][a-z0-9-]{0,62}")&&sequence>0&&sequence<=MAX_SEQUENCE;}
 static boolean size(long n){return n>0&&n<=LIMIT;}
 private static MessageDigest digest()throws IOException{try{return MessageDigest.getInstance("SHA-256");}catch(NoSuchAlgorithmException e){throw new IOException(e);}}
 static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte x:b)s.append(String.format(Locale.ROOT,"%02x",x&255));return s.toString();}
 private static void live(BooleanSupplier fresh)throws IOException{if(!fresh.getAsBoolean())throw new IOException("Expired");}
 static boolean matches(File f,long length,String hash,BooleanSupplier fresh)throws IOException{
  if(f==null||!f.isFile()||!size(length)||f.length()!=length||!digestValid(hash))return false;
  MessageDigest md=digest();byte[] b=new byte[BUFFER];long n=0;int k;
  try(InputStream in=new FileInputStream(f)){while((k=in.read(b))!=-1){live(fresh);n+=k;if(n>length)return false;md.update(b,0,k);}}
  live(fresh);return n==length&&hash.equals(hex(md.digest()));
 }
 private static long u32(DataInputStream d)throws IOException{return Integer.toUnsignedLong(Integer.reverseBytes(d.readInt()));}
 static void reconstruct(File base,File patch,File out,long baseSize,String baseHash,long patchSize,String patchHash,long targetSize,String targetHash,BooleanSupplier fresh)throws IOException{
  boolean ok=false;
  try{
   if(out==null||out.equals(base)||out.equals(patch)||!size(targetSize)||!digestValid(targetHash)||patchSize<88||patchSize>=targetSize||!matches(base,baseSize,baseHash,fresh)||!matches(patch,patchSize,patchHash,fresh))throw new IOException("Invalid input");
   byte[] h=new byte[32],magic=new byte[8],b=new byte[BUFFER];MessageDigest md=digest();long produced=0,pos=80;
   try(DataInputStream in=new DataInputStream(new BufferedInputStream(new FileInputStream(patch),BUFFER));RandomAccessFile old=new RandomAccessFile(base,"r");OutputStream dest=new BufferedOutputStream(new FileOutputStream(out),BUFFER)){
    in.readFully(magic);if(!"SIADELT1".equals(new String(magic,java.nio.charset.StandardCharsets.US_ASCII))||u32(in)!=baseSize||u32(in)!=targetSize)throw new IOException("Wrong header sizes");
    in.readFully(h);if(!baseHash.equals(hex(h)))throw new IOException("Wrong base");
    in.readFully(h);if(!targetHash.equals(hex(h)))throw new IOException("Wrong target");
    while(pos<patchSize){
     live(fresh);
     if(patchSize-pos<8)throw new IOException("Truncated record");
     long offset=u32(in),n=u32(in);pos+=8;
     if(n<1||n>MAX_BLOCK||n>targetSize-produced||(n<MIN_BLOCK&&produced+n!=targetSize))throw new IOException("Invalid block");
     boolean literal=offset==0xffffffffL;
     if(literal){if(n>patchSize-pos)throw new IOException("Truncated literal");pos+=n;}
     else{if(offset>baseSize||n>baseSize-offset)throw new IOException("Bad range");old.seek(offset);}
     for(long remain=n;remain>0;){live(fresh);int k=(int)Math.min(remain,b.length);if(literal)in.readFully(b,0,k);else old.readFully(b,0,k);dest.write(b,0,k);md.update(b,0,k);remain-=k;}
     produced+=n;
    }
    if(in.read()!=-1||produced!=targetSize||!targetHash.equals(hex(md.digest())))throw new IOException("Target integrity");
   }
   live(fresh);
   if(out.length()!=targetSize)throw new IOException("Wrong result size");
   ok=true;
  }finally{if(!ok&&out!=null&&!out.equals(base)&&!out.equals(patch))out.delete();}
 }
 private static String prefix(String pin,String project){return pin+"."+project+".";}
 private static String name(String pin,String project,long seq,String hash){return prefix(pin,project)+seq+"."+hash+".apk";}
 private static File[] entries(File dir){File[] files=dir.listFiles(f->f.isFile()&&f.getName().matches(VALID_FILE));return files==null?new File[0]:files;}
 private static long sequence(File f){try{return Long.parseLong(f.getName().split("\\.")[2]);}catch(Exception e){return Long.MAX_VALUE;}}
 static synchronized boolean hasOlder(File dir,String pin,String project,long target){if(!identity(pin,project,target))return false;for(File f:entries(dir))if(f.getName().startsWith(prefix(pin,project))&&sequence(f)<target&&size(f.length()))return true;return false;}
 static synchronized File find(File dir,String pin,String project,long sequence,long length,String hash){
  if(!identity(pin,project,sequence)||!digestValid(hash)||!size(length))return null;
  File f=new File(dir,name(pin,project,sequence,hash));
  try{return matches(f,length,hash,()->true)?f:null;}catch(IOException e){return null;}
 }
 static synchronized boolean remember(File dir,String pin,String project,long seq,File source,long length,String hash){return remember(dir,pin,project,seq,source,length,hash,()->true);}
 static synchronized boolean remember(File dir,String pin,String project,long seq,File source,long length,String hash,BooleanSupplier fresh){
  if(!fresh.getAsBoolean()||!identity(pin,project,seq)||!digestValid(hash)||!size(length))return false;
  File temp=null;
  try{
   if(!dir.isDirectory()&&!dir.mkdirs())return false;
   if(dir.getUsableSpace()<length+16777216)return false;
   for(File f:entries(dir))if(f.getName().startsWith(prefix(pin,project))&&sequence(f)>=seq)return false;
   temp=File.createTempFile("delta-cache-",".part",dir);
   try(InputStream in=new FileInputStream(source);OutputStream out=new FileOutputStream(temp)){byte[] b=new byte[BUFFER];long n=0;int k;while((k=in.read(b))!=-1){live(fresh);n+=k;if(n>length)return false;out.write(b,0,k);}}
   if(!matches(temp,length,hash,fresh))return false;
   File dest=new File(dir,name(pin,project,seq,hash));
   // Do not store a fifth entry, even briefly after rename.
   for(File f:entries(dir))if(f.getName().startsWith(prefix(pin,project))&&!f.delete())return false;
   File[] files=entries(dir);Arrays.sort(files,Comparator.comparingLong(File::lastModified));
   for(int i=0;i<=files.length-4;i++)if(!files[i].delete())return false;
   live(fresh);if(!temp.renameTo(dest))return false;
   temp=null;return true;
  }catch(Exception e){return false;}finally{if(temp!=null)temp.delete();}
 }
 static synchronized void clear(File dir){for(File f:entries(dir))f.delete();File[] parts=dir.listFiles((d,n)->n.startsWith("delta-cache-")&&n.endsWith(".part"));if(parts!=null)for(File f:parts)f.delete();}
 static synchronized void prunePartial(File dir){File[] parts=dir.listFiles((d,n)->n.startsWith("delta-cache-")&&n.endsWith(".part"));if(parts!=null)for(File f:parts)f.delete();}
}

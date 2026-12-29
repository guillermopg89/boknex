package app.boknex.android;
import java.io.*;
import java.util.Arrays;
import java.util.function.BooleanSupplier;
public final class VerifiedExportTest {
 static final byte[] DATA={97,98,99};
 static final String HASH="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
 static final class Target implements VerifiedExport.Destination {
  boolean closed,read;String mode;
  Target(String mode){this.mode=mode;}
  ByteArrayOutputStream bytes=new ByteArrayOutputStream(){
   public void close()throws IOException{closed=true;if("close".equals(mode))throw new IOException();}
  };
  public OutputStream openWrite(){return mode.equals("missing")?null:bytes;}
  public InputStream openRead(){
   if(!closed)throw new AssertionError("verify before close");
   read=true;
   if(mode.equals("unreadable"))return null;
   byte[] data=bytes.toByteArray();
   if(mode.equals("changed"))data[1]++;
   if(mode.equals("truncated"))data=Arrays.copyOf(data,2);
   if(mode.equals("oversized"))data=Arrays.copyOf(data,4);
   return new ByteArrayInputStream(data);
  }
 }
 public static void main(String[] args)throws Exception{
  if(args.length==2){
   File input=new File(args[0]);
   File output=File.createTempFile("boknex-export-", ".bin");
   try(InputStream source=new FileInputStream(input)){
    VerifiedExport.save(source,new VerifiedExport.Destination(){
     public OutputStream openWrite()throws IOException{return new FileOutputStream(output);}
     public InputStream openRead()throws IOException{return new FileInputStream(output);}
    },input.length(),args[1],()->true);
    if(!Arrays.equals(java.nio.file.Files.readAllBytes(input.toPath()),java.nio.file.Files.readAllBytes(output.toPath())))throw new AssertionError("Read-back mismatch");
    System.out.println("Verified disk read-back: "+output.length());
   }finally{java.nio.file.Files.deleteIfExists(output.toPath());}
  }
  for(String mode:new String[]{"ok","close","missing","unreadable","changed","truncated","oversized","expired","afterClose","afterRead","source"}){
   Target dest=new Target(mode);
   BooleanSupplier fresh=()->!mode.equals("expired")&&!(mode.equals("afterClose")&&dest.closed)&&!(mode.equals("afterRead")&&dest.read);
   try{
    VerifiedExport.save(new ByteArrayInputStream(mode.equals("source")?new byte[]{97,97,99}:DATA),dest,3,HASH,fresh);
    if(!mode.equals("ok")||!dest.read)throw new AssertionError(mode);
   }catch(IOException expected){
    if(mode.equals("ok"))throw expected;
    if((mode.equals("close")||mode.equals("source")||mode.equals("afterClose"))&&dest.read)throw new AssertionError(mode);
    if(mode.equals("expired")&&dest.bytes.size()!=0)throw new AssertionError(mode);
   }
   System.out.println("PASS "+mode);
  }
 }
}

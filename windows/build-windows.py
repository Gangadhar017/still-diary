import re, subprocess, struct, pathlib
DLLS={'KERNEL32.dll':['GetEnvironmentVariableW','lstrcatW','CreateDirectoryW','CreateFileW','WriteFile','CloseHandle','ExitProcess'],'SHELL32.dll':['ShellExecuteW'],'USER32.dll':['MessageBoxW']}
def generate(base):
  lines=['.section .idata,"aw"','.balign 8','anchor:']
  for i in range(len(DLLS)):
    lines.append(f'.long lookup{i}-anchor+{base},0,0,dll{i}-anchor+{base},iat{i}-anchor+{base}')
  lines.append('.long 0,0,0,0,0')
  for i,(dll,names) in enumerate(DLLS.items()):
    lines+=['.balign 8',f'lookup{i}:']+[f'.quad hint_{n}-anchor+{base}' for n in names]+['.quad 0']
  for i,(dll,names) in enumerate(DLLS.items()):
    lines+=['.balign 8',f'iat{i}:']
    for n in names: lines+=[f'iat_{n}:',f'.quad hint_{n}-anchor+{base}']
    lines+=['.quad 0']
  for i,(dll,names) in enumerate(DLLS.items()):
    lines+=[f'dll{i}: .asciz "{dll}"']
    for n in names: lines+=['.balign 2',f'hint_{n}: .short 0',f'.asciz "{n}"']
  pathlib.Path('imports.s').write_text('\n'.join(lines)+'\n')
def link():
  subprocess.run(['as','--64','launcher.s','-o','launcher.o'],check=True)
  subprocess.run(['ld','-m','i386pep','--entry=start','--subsystem','windows','--image-base','0x140000000','launcher.o','-o','Still-Diary.exe'],check=True)
def symbols():
  out=subprocess.check_output(['nm','Still-Diary.exe'],text=True)
  return {x[2]:int(x[0],16)-0x140000000 for line in out.splitlines() if len(x:=line.split())==3 and re.fullmatch('[0-9a-fA-F]+',x[0])}
generate(0); link(); base=symbols()['anchor']; generate(base); link()
s=symbols(); assert s['anchor']==base
p=pathlib.Path('Still-Diary.exe'); data=bytearray(p.read_bytes()); pe=struct.unpack_from('<I',data,0x3c)[0]; opt=pe+24
assert data[pe:pe+4]==b'PE\0\0'
# ld prepends a terminating descriptor when linking ELF .idata sections.
# Point the PE import directory at our real descriptor array.
struct.pack_into('<II',data,opt+112+8,base,(len(DLLS)+1)*20)
iat_start=s['iat0']; iat_end=s['iat2']+16
struct.pack_into('<II',data,opt+112+12*8,iat_start,iat_end-iat_start)
nsect=struct.unpack_from('<H',data,pe+6)[0]; optsz=struct.unpack_from('<H',data,pe+20)[0]
for i in range(nsect):
 off=opt+optsz+i*40
 if data[off:off+8].rstrip(b'\0')==b'.idata':
  flags=struct.unpack_from('<I',data,off+36)[0];struct.pack_into('<I',data,off+36,flags|0x80000000)
# Clear PE checksum after header patch. Ordinary unsigned GUI applications allow zero.
struct.pack_into('<I',data,opt+64,0)
p.write_bytes(data)
print('Windows x64 executable:',len(data),'bytes')

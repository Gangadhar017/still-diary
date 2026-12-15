.text
.global start
start:
 sub $88,%rsp
 lea envname(%rip),%rcx
 lea pathbuf(%rip),%rdx
 mov $32000,%r8d
 call *iat_GetEnvironmentVariableW(%rip)
 test %eax,%eax
 jz fail
 cmp $31900,%eax
 jae fail
 lea pathbuf(%rip),%rcx
 lea folder(%rip),%rdx
 call *iat_lstrcatW(%rip)
 lea pathbuf(%rip),%rcx
 xor %edx,%edx
 call *iat_CreateDirectoryW(%rip)
 lea pathbuf(%rip),%rcx
 lea filename(%rip),%rdx
 call *iat_lstrcatW(%rip)
 lea pathbuf(%rip),%rcx
 mov $0x40000000,%edx
 mov $1,%r8d
 xor %r9d,%r9d
 movq $2,32(%rsp)
 movq $0x80,40(%rsp)
 movq $0,48(%rsp)
 call *iat_CreateFileW(%rip)
 cmp $-1,%rax
 je fail
 mov %rax,%r12
 mov %r12,%rcx
 lea payload(%rip),%rdx
 mov $(payload_end-payload),%r8d
 lea written(%rip),%r9
 movq $0,32(%rsp)
 call *iat_WriteFile(%rip)
 mov %eax,%r13d
 mov %r12,%rcx
 call *iat_CloseHandle(%rip)
 test %r13d,%r13d
 jz fail
 cmpl $(payload_end-payload),written(%rip)
 jne fail
 xor %ecx,%ecx
 lea operation(%rip),%rdx
 lea pathbuf(%rip),%r8
 xor %r9d,%r9d
 movq $0,32(%rsp)
 movq $1,40(%rsp)
 call *iat_ShellExecuteW(%rip)
 cmp $32,%rax
 jbe fail
 xor %ecx,%ecx
 call *iat_ExitProcess(%rip)
fail:
 xor %ecx,%ecx
 lea errmsg(%rip),%rdx
 lea caption(%rip),%r8
 mov $0x10,%r9d
 call *iat_MessageBoxW(%rip)
 mov $1,%ecx
 call *iat_ExitProcess(%rip)
.data
.balign 16
written: .long 0
pathbuf: .space 65536
.section .rodata,"a"
.balign 2
envname: .short 76,79,67,65,76,65,80,80,68,65,84,65,0
folder: .short 92,83,116,105,108,108,68,105,97,114,121,0
filename: .short 92,83,116,105,108,108,46,104,116,109,108,0
operation: .short 111,112,101,110,0
caption: .short 83,116,105,108,108,32,68,105,97,114,121,0
errmsg: .short 67,111,117,108,100,32,110,111,116,32,111,112,101,110,32,83,116,105,108,108,46,32,67,104,101,99,107,32,100,105,115,107,32,115,112,97,99,101,32,97,110,100,32,121,111,117,114,32,100,101,102,97,117,108,116,32,98,114,111,119,115,101,114,46,0
payload:
.incbin "Still.html"
payload_end:
.include "imports.s"

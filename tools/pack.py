# SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
# Puts the files of the wardrobe folder into one: length of the index, index { name: [start, size] }, files.
#   python3 pack.py <folder> ../assets/anime/wear.pack
import sys,os,json,struct
ix={};out=bytearray()
for n in sorted(os.listdir(sys.argv[1])):
    b=open(os.path.join(sys.argv[1],n),'rb').read();ix[n]=[len(out),len(b)];out+=b;out+=b'\0'*(-len(out)%4)
j=json.dumps(ix,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(sys.argv[2],'wb').write(struct.pack('<I',len(j))+j+out);print(len(ix),'files',(len(j)+len(out))//1024,'KB')

"""Publish checksums for coherent dataset updates across both hosting services."""
from pathlib import Path
import hashlib,json
def manifest():
    p=Path('public')
    return {f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted([*p.glob('[01].[asm]'),*p.glob('[01].r[012]')])}
if __name__=='__main__':
    Path('public/network.json').write_text(json.dumps(manifest(),indent=2)+'\n')

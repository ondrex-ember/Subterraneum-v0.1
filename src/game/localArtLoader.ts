/** Browser-local image decoding. The production bundle embeds authored art as data URLs.
 * In development the URLs are ordinary same-origin Vite assets.
 */
import * as THREE from 'three';

export async function loadLocalImage(url:string):Promise<HTMLImageElement> {
  const img = new Image();
  return new Promise<HTMLImageElement>((resolve,reject)=>{
    const label=url.startsWith('data:')?'vestavěný obrázek':url;
    let done=false;
    const finish=(error?:Error)=>{
      if(done)return;
      done=true;
      clearTimeout(timer);
      img.onload=null;
      img.onerror=null;
      if(error)reject(error);
      else resolve(img);
    };
    const timer=setTimeout(()=>finish(new Error('Vypršel čas načtení: '+label)),15000);
    img.onload=()=>img.naturalWidth>0&&img.naturalHeight>0?finish():finish(new Error('Prázdný obrázek: '+label));
    img.onerror=()=>finish(new Error('Nelze načíst: '+label));
    // Bundled data URIs and same-origin local files do not need crossOrigin=anonymous.
    img.src=url;
  });
}
export async function loadLocalTexture(url:string):Promise<THREE.Texture<HTMLImageElement>> {
  const image=await loadLocalImage(url);
  const texture=new THREE.Texture(image);
  texture.needsUpdate=true;
  return texture;
}

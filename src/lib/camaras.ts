import type { GrupoCamaras, TransmisionCamara } from "@/types";

export function filtrarGruposCamaras(
  grupos: GrupoCamaras[],
  busqueda: string,
): GrupoCamaras[] {
  const texto = busqueda.trim().toLocaleLowerCase("es");
  return grupos
    .map((grupo) => ({
      ...grupo,
      camaras: grupo.nombre.toLocaleLowerCase("es").includes(texto)
        ? grupo.camaras
        : grupo.camaras.filter((camara) =>
            `${camara.nombre} ${camara.ubicacion ?? ""}`
              .toLocaleLowerCase("es")
              .includes(texto),
          ),
    }))
    .filter((grupo) => grupo.camaras.length > 0);
}

export function urlWebCamara(valor: string): string {
  const url = new URL(valor);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("La transmisión no tiene una dirección web válida.");
  }
  return url.href;
}

export function htmlImou(
  transmision: Extract<TransmisionCamara, { tipo: "imou" }>,
  fondo: string,
  texto: string,
): string {
  const base = urlWebCamara(transmision.sdk_base_url);
  const datos = JSON.stringify({ ...transmision, sdk_base_url: base }).replace(
    /</g,
    "\\u003c",
  );
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>html,body{margin:0;width:100%;height:100%;background:${fondo};color:${texto}}#visor{width:100%;height:100%}#estado{position:absolute;top:0;left:0;right:0;padding:12px;font:14px sans-serif;pointer-events:none}</style>
    </head><body><div id="visor"></div><div id="estado">Abriendo transmisión...</div><script>
    const datos=${datos};
    function estado(mensaje){document.getElementById('estado').textContent=mensaje;}
    const estilos=document.createElement('link');estilos.rel='stylesheet';estilos.href=datos.sdk_base_url+'imou-player.css';document.head.appendChild(estilos);
    const script=document.createElement('script');script.src=datos.sdk_base_url+'imou-player.js';
    script.onerror=()=>estado('No se pudo cargar el reproductor. Reintente.');
    script.onload=()=>{try{
      const contenedor=document.getElementById('visor');
      const reproductor=new imouPlayer({id:'visor',width:contenedor.clientWidth,height:contenedor.clientHeight,
        deviceId:datos.device_id,channelId:datos.canal,token:datos.kit_token,type:1,streamId:1,muted:true,controls:true,
        templateMode:'pc',WasmLibPath:datos.sdk_base_url,dpr:window.devicePixelRatio||1,
        handleCallBack:evento=>{if(evento&&evento.type==='play')estado('');},
        handleError:()=>estado('No se pudo reproducir la cámara. Reintente.')});
      window.addEventListener('pagehide',()=>{if(reproductor.destroy)reproductor.destroy();});
    }catch{estado('No se pudo iniciar el reproductor. Reintente.')}};
    document.head.appendChild(script);</script></body></html>`;
}

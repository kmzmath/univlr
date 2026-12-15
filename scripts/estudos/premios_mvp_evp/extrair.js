// Monta o banco do site em memória (sem gravar database.json) e salva só o que o Top 20 usa.
// Uso, na raiz do projeto: node --max-old-space-size=9000 scripts/estudos/premios_mvp_evp/extrair.js
const fs=require("fs"),path=require("path");
const { carregar } = require("../carregar_univlr.js");
const { files, metadata, manifest, readJson, resumo } = carregar();
if (resumo.falhas || resumo.recusados) throw new Error(JSON.stringify(resumo));
const pesos=readJson("ranking-weights.json");
const db = globalThis.buildDatabase(manifest.events, files, metadata, globalThis.prepareTeamProfiles(readJson("team-profiles.json")), pesos);
const fase=new Map((db.ranking.observations||[]).map(o=>[o.id,[o.phase,o.bestOf]]));
const ms=(v)=>{const n=typeof v==="number"?v:(/^\d+$/.test(String(v))?Number(v):Date.parse(v)); return n?(n<1e11?n*1000:n):null};
const seriePorMapa=new Map(); for(const s of db.matchSeries) for(const m of s.maps||[]) seriePorMapa.set(m.id,s);
const saida={geradoEm:new Date().toISOString(),
 eventos:db.tournaments.map(t=>({id:t.id,nome:t.name,tier:t.tier||"",tipo:t.type||"",ini:ms(t.startAt||t.start),fim:ms(t.endAt||t.end),status:t.status,equipes:t.teamCount,mvp:t.mvp||"",colocacoes:(t.placements||[]).map(p=>[p.range,p.id]),pesos:pesos.tournaments[t.id]||null})),
 mapas:db.matches.map(m=>({id:m.id,ev:m.eventId,serie:m.seriesKey,cod:m.seriesCode,t:m.startedAt,mapa:m.mapName,a:m.teamA.id,b:m.teamB.id,pa:m.teamA.score,pb:m.teamB.score,v:m.winnerId,r:m.rounds,fase:fase.get(m.id)?.[0]||null,md:seriePorMapa.get(m.id)?.label||null,
   l:m.players.map(p=>[p.id,p.teamId,p.rounds,p.raating_3,p.kills,p.deaths,p.assists,p.acs,p.adr,p.kastFrac,p.adjustedRoundSwingTotalPp,p.agent])})),
 semanas:db.rankingSnapshots.map(s=>({t:ms(s.cutoffAt),s:Object.fromEntries((s.teams||[]).map(t=>[t.id,Math.round(t.score*10)/10])),v:Object.fromEntries((s.teams||[]).filter(t=>t.validRank).map(t=>[t.id,t.validRank]))})),
 jogadores:Object.fromEntries(db.players.map(p=>[p.id,{nick:p.nick,handle:p.handle,time:p.currentTeam||p.teamId,registrado:!!p.registered,slug:p.routeSlug}])),
 equipes:Object.fromEntries(db.teams.map(t=>[t.id,{nome:t.name,org:t.org||""}]))};
fs.writeFileSync(path.join(__dirname,"base.json"),JSON.stringify(saida));
fs.writeFileSync(path.join(__dirname,"chaves.json"),JSON.stringify(Object.fromEntries(db.tournaments.map(t=>[t.id,{bracket:t.bracket||null,format:t.format||null}]))));
const jogados=new Set(saida.mapas.map(m=>m.ev));
fs.writeFileSync(path.join(__dirname,"pontos_campeonatos.json"),JSON.stringify(Object.fromEntries(Object.entries(pesos.tournaments).filter(([id])=>jogados.has(id)).map(([id,t])=>[id,t.placementPoints||null])),null,1));
console.log(saida.eventos.length,saida.mapas.length,saida.semanas.length,"sem fase:",saida.mapas.filter(m=>!m.fase).length);

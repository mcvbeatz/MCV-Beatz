import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/combat.js';
import {fireColors} from '../src/fire-cosmetics.js';
import {LobbyRoom} from '../src/lobby-room.js';
import {packGame,unpackGame} from '../src/multiplayer-protocol.js';
const equipped={outfit:'fire:outfit:jade',skin:'fire:skin:jade',aura:'mastery:fire:15'};
for(const mode of ['war','tdm','ffa','ctf','rush','gridiron','turnpike','roulette']) {
 test(`${mode}: repeated respawns retain match appearance while clearing temporary combat state`,()=>{
  const g=new Combat({mode,element:'fire',enemyElement:'water',mapId:'classic'}),a=g.player;
  a.cosmetics={...equipped};a.displayName='Player';const appearance=a.cosmetics,id=a.id;
  for(let life=0;life<3;life++){
   a.alive=false;a.hp=0;a.deaths=life+1;a.kills=2;a.burn=4;a.stagger=2;a.boost=4;
   g.respawn(a);
   assert.equal(g.player,a);assert.equal(a.id,id);assert.equal(a.displayName,'Player');
   assert.equal(a.cosmetics,appearance);assert.deepEqual(a.cosmetics,equipped);
   assert.equal(a.deaths,life+1);assert.equal(a.kills,2);assert.equal(a.alive,true);
   assert.equal(a.hp,a.maxHp);assert.equal(a.burn,0);assert.equal(a.stagger,0);assert.equal(a.boost,0);
  }
 });
}
test('night conversion and return to Light keep equipped appearance without applying Fire colors to other forms',()=>{
 const g=new Combat({mode:'corruption',element:'light'}),a=g.player;
 a.cosmetics={...equipped};a.displayName='Survivor';const before=a.cosmetics;
 g.nightForm(a,'dark',1);assert.equal(a.cosmetics,before);assert.equal(a.displayName,'Survivor');assert.deepEqual(fireColors(a.element,a.cosmetics),[]);
 g.nightForm(a,'light',0,true);assert.equal(a.cosmetics,before);assert.equal(a.displayName,'Survivor');assert.deepEqual(fireColors(a.element,a.cosmetics),[]);
});
test('authoritative War death and scheduled respawn retain cosmetics in shared snapshots',()=>{
 const room=new LobbyRoom('war');room.join('owner','Owner','fire',equipped);room.join('peer','Peer','water');room.startBattle();
 const g=room.game,a=g.fighters.find(f=>f.id===room.members.get('owner').actorId),enemy=g.fighters.find(f=>f.team!==a.team);
 const colors={...a.cosmetics};g.ai=()=>{};
 g.fell(a,{killer:enemy});assert.equal(a.alive,false);g.time=a.respawnAt;g.update(.03,{x:0,y:0},false);
 assert.equal(a.alive,true);assert.deepEqual(a.cosmetics,colors);
 const received=unpackGame(JSON.parse(JSON.stringify(packGame(g))));
 assert.deepEqual(received.fighters.find(f=>f.id===a.id).cosmetics,colors);
 assert.equal(received.fighters.find(f=>f.id===a.id).displayName,'Owner');
});

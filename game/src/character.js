// character.js — who lives in Embervale: the hero's look and the six NPCs
// (elder, innkeeper, smith + apprentice, fisher, forest ranger), each with a
// distinct palette/silhouette reused by the world renderer and dialogue portraits.

export const HERO_LOOK = {
  skin: '#f2c294', hair: '#3a2a1c', hairL: 'rgba(255,205,140,.5)', hairStyle: 'spiky',
  top: '#1f8a70', topD: '#166b56', bottom: '#4a3a5e', bottomD: '#3a2d4a',
  trim: '#ffd97a', scarf: '#e84a3c', sword: true, strap: true, backpack: true,
};

export const NPCS = [
  { id: 'elder', name: 'Elder Maren', title: 'Village Elder', scene: 'world', x: 772, y: 1652, dir: 'right',
    look: { skin: '#e8b48c', hair: '#f2eee2', hairL: 'rgba(255,255,255,.6)', hairStyle: 'bun',
            top: '#6b4a8a', topD: '#543a6e', bottom: '#4a3566', bottomD: '#3a2a52', trim: '#ffd97a', robe: true, staff: true } },
  { id: 'sella', name: 'Sella the Smith', title: 'Master Smith', scene: 'world', x: 1308, y: 1606, dir: 'down',
    look: { skin: '#c98a5a', hair: '#2e2a26', hairL: 'rgba(200,215,255,.35)', hairStyle: 'ponytail',
            top: '#b85c2e', topD: '#96481f', bottom: '#3a3630', bottomD: '#2b2822', trim: '#ff9a3c', apron: true } },
  { id: 'bram', name: 'Bram', title: 'Innkeeper of the Sleepy Fox', scene: 'inn', x: 600, y: 372, dir: 'down',
    look: { skin: '#d99a68', hair: '#5a3a1e', hairL: 'rgba(255,205,140,.4)', hairStyle: 'beard',
            top: '#a63d2a', topD: '#86301f', bottom: '#5e4630', bottomD: '#48351f', trim: '#ffe9b0', apron: true } },
  { id: 'pip', name: 'Pip', title: "Smith's Apprentice", scene: 'smith', x: 830, y: 400, dir: 'left', small: true,
    look: { skin: '#f0be96', hair: '#c96a2e', hairL: 'rgba(255,220,160,.5)', hairStyle: 'cap',
            top: '#4a6b8a', topD: '#3a5670', bottom: '#5e4a30', bottomD: '#483a24', trim: '#ffd97a' } },
  { id: 'wren', name: 'Wren', title: 'Lake Fisher', scene: 'world', x: 1668, y: 838, dir: 'left',
    look: { skin: '#a86a42', hair: '#1e1a16', hairL: 'rgba(255,230,180,.3)', hairStyle: 'hat',
            top: '#e8b83c', topD: '#c69a2a', bottom: '#3a5e6b', bottomD: '#2d4a54', trim: '#fff3d0' } },
  { id: 'rowan', name: 'Rowan', title: 'Pinewood Ranger', scene: 'world', x: 548, y: 512, dir: 'down',
    look: { skin: '#e0aa7e', hair: '#4a2e1a', hairL: 'rgba(255,205,140,.4)', hairStyle: 'hood',
            top: '#2e6b3a', topD: '#22542c', bottom: '#4a3a26', bottomD: '#382c1c', trim: '#a8e063', bow: true } },
];

export const npcById = id => NPCS.find(n => n.id === id);
export const npcsInScene = scene => NPCS.filter(n => n.scene === scene);

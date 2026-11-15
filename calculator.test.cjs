const {test}=require('node:test');const assert=require('node:assert/strict');const {cost,dimensions}=require('./calculator.js');const p={height:10,kitchen:1400,box:1300,panel:900};
test('matches original calculator across all room types',()=>{assert.equal(cost({type:'Kitchen',base:10,wall:8,loft:8},p),86800);for(const type of ['MBR','CBR','GBR'])assert.equal(cost({type,wardrobe:6,dressing:3},p),81900);assert.equal(cost({type:'TV Unit',tv:5},p),6500);assert.equal(cost({type:'Paneling',panel:8},p),72000)});
test('converts explicit units and feet/inches',()=>{const d=dimensions(`10' 6" 3048 mm 3.048 m 30.48 cm 12 inches`);assert.deepEqual(d.map(x=>x.feet),[10.5,10,10,1,1])});
test('does not invent units for unlabeled numbers',()=>assert.deepEqual(dimensions('Kitchen 3000 x 4000'),[]));
test('rejects negative and invalid inputs',()=>{assert.throws(()=>cost({type:'Kitchen',base:-2},p));assert.throws(()=>cost({type:'Paneling',panel:8},{...p,height:0}));assert.throws(()=>cost({type:'TV Unit',tv:'oops'},p))});
test('missing quantities excluded',()=>assert.equal(cost({type:'Kitchen'},p),0));
test('handles architectural hyphen notation and curly quotes',()=>{assert.deepEqual(dimensions(`10'-8” x 12’-0”`).map(x=>x.feet),[10.667,12])});

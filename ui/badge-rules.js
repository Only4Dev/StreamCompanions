// Route order is the persistent ID. Trigger, action, strength, cooldown, chance.
export const medals=`Último bastión low guard 10 20
Manantial heal veil 8 13
Arco voltaico hit chain 4 12 18
Árbol de vida hurt tree 3 18 30
Nube tóxica ko poison 4 16
Espejo mental status reflect 5 15
Caldera burn blast 5 14
Falla sísmica loss quake 6 18
Corriente ascendente open haste 6 90
Colmena hit bees 2 18 10
Leche fresca low heal 10 16
Luz espectral loss drain 6 16
Revancha hurt counter 6 14 24
Muralla mineral sand wall 7 18
Frente polar open hail 8 22
Furia dracónica last chain 7 15
Cantera hurt sandstorm 7 22 22
Segundo aire ko haste 8 13
Bobina storm chain 5 12
Géiser low sun 8 21
Descanso last heal 13 17
Viento limpio hit cleanse 1 14 25
Órbita doble heal chain 3 14
Marea alta open rain 9 23
Esquirlas sand blast 4 13
Raíces grass tree 4 18
Danza fúnebre ko drain 5 16
Puño vital hit drain 4 14 16
Resaca rain quake 4 14
Búnker low wall 6 20
Aurora snow veil 9 13
Sobrecarga status chain 5 14
Trío elemental climate haste 6 14
Memoria loss heal 11 15
Capullo status guard 10 15
Pasarela hit haste 5 13 18
Arena movediza sand quake 5 14
Vuelo rasante low cleanse 2 14
Estalactitas snow shards 3 12
Escama final last guard 15 18
Polen solar sun cleanse 2 14
Avalancha hurt shards 3 16 20
Contraataque low counter 8 15
Jardín lluvia rain tree 3 17
Pararrayos storm veil 10 14
Lazo de seda heal haste 4 14
Eclipse status drain 5 17
Glaciar low hail 10 22
Rito de entrada open veil 6 90
Laguna hurt rain 8 22 25
Danza del fuego sun blast 5 14
Banquete ko tree 3 19
Carga solar sun chain 5 13
Ofrenda loss reflect 6 16
Pétalos heal cleanse 2 15
Polvo volcánico open sandstorm 9 22
Pradera open grass 9 22
Oleaje rain heal 8 15
Antorcha open sun 9 22
Guardia firme hurt guard 8 17 25
Encanto low reflect 5 15
Pedregal ko shards 4 14
Bis last haste 9 12
Ojo del ciclón climate wall 7 17
Pastelería grass heal 9 14
Lienzo vivo grass haste 7 14
Directo eléctrico ko chain 5 13
Sal marina rain cleanse 3 14
Hora extra last counter 8 15
Coro espectral loss chain 6 15
Clarividencia open wall 5 90
Nieve polvo snow haste 8 13`.split('\n').map(line=>{
 const [,name,when,what,n,cd,p]=line.match(/^(.+?) (\w+) (\w+) (\d+) (\d+)(?: (\d+))?$/)
 return {name,when,what,n:+n,cd:+cd,p:+p||100}
})
export function equipped(ids,count){
 return Array.isArray(ids)&&ids.length<=3&&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<count&&medals[i])?ids:[]
}

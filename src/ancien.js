'use strict';
// Nom utilisé avant RéRéLab, gardé sous forme codée. Il ne s'affiche jamais : il sert seulement à reconnaître
// une ancienne installation, pour la renommer sans perdre les réglages ni les parties, et à vérifier l'empreinte du moteur.
const NOM = Buffer.from('RHJlYW1SUA==', 'base64').toString(), COURT = NOM.slice(0, 5);
module.exports = { NOM, COURT, PETIT: NOM.toLowerCase(), GRAND: NOM.toUpperCase(), SECTION: `.${COURT.toLowerCase()}`, MANETTE: `${COURT.toUpperCase()}_PAD` };

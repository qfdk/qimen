/**
 * 八神排布：值符神随值符星落宫，阳遁顺时针、阴遁逆时针
 */

'use strict';

const { LUO_SHU_ORDER, BA_SHEN } = require('./constants');

function distributeBaShen(zhiFuGong, type) {
    const dir = type === 'yang' ? 1 : -1;
    const start = LUO_SHU_ORDER.indexOf(zhiFuGong);
    const baShen = { '5': '' };
    Object.keys(BA_SHEN).forEach((shen, i) => {
        baShen[LUO_SHU_ORDER[(start + dir * i + 8) % 8]] = shen;
    });
    return baShen;
}

module.exports = { distributeBaShen };

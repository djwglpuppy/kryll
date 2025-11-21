import { Grid } from '@kryll/monome';


const grid = new Grid();
await grid.connect();

grid.reset();

let on = false;
// setInterval(() => {
//     on = !on;
//     grid.device?.levelAll(on ? 7 : 0);
// }, 60);

// grid.addGridBar({
//     dir: 'LEFT',
//     index: 7,
//     renderOnValueChange: true,
//     touchStart(value) {
//         this.value = value;
//         setTimeout(() => {
//             this.destroy();
//         }, 2000);
//     }
// });
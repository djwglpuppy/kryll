// console.log("OSC ready");

// const buffers = await Promise.all(
//     (await fs.readdir(SAMPLE_DIR, { withFileTypes: true }))
//     .filter(f => f.isFile())
//     .filter(f => /\.(wav|aiff|aif|flac|ogg|mp3)$/i.test(f.name))
//     .map(f => path.join(SAMPLE_DIR, f.name))
//     .map(sc.createBuffer.bind(sc))
// );

// let items: Record<string, PlayBuffer | null> = {};
// grid.device.on('key', async ({ x, y, s }) => {
//     if (!buffers[x]) return;
//     if (s === 1 &&  y === 0) {
//         if (items[`${x}_${y}`]) {
//             items[`${x}_${y}`]?.stop();
//             items[`${x}_${y}`] = null;
//             grid.device.levelSet(x, y, 0);
//             return;
//         }
//         items[`${x}_${y}`] = await sc.playBuffer(buffers[x].id, { amp: 0 });
//         grid.device.levelSet(x, y, 15);
//     }
//     if (s === 1 &&  y > 0 && items[`${x}_0`]) {
//         console.log(y / 7);
//         items[`${x}_0`]?.setParam('amp', y == 1 ? 0 : y / 15);
//     }
// });



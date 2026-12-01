global.window = global;
const P = require(__dirname + '/../../js/pcap.js'); global.Pcap = P;
require(__dirname + '/../../js/view-pcap.js');
const u8 = window.RR_VIEWS.pcapSample();
const R = P.analyze(u8);
console.log(R.error || '', R.packets, R.linkName, R.counts);
R.findings.forEach(f => console.log(f.sev, f.id, '|', f.title));
console.log(R.tcp.retrans, R.dns);

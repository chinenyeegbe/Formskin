const html = `<noscript><meta http-equiv="refresh" content="0;url=https://docs.google.com/forms/d/e/1FAIpQLSdvjHDjbO4KdMV20I-_9PmGEByAPyBhD7SERnXFoCVxh7oJYg/viewform?usp=send_form"></noscript>
<div jscontroller="KjEEgd" jsaction="rcuQ6b:Q7Cnrc" data-desktop-link="https://forms.gle/qyPhy8ts9TebjG7Q7?_imcp=1" data-iPad-link="https://forms.gle/qyPhy8ts9TebjG7Q7?_iipp=1"></div>`;

const m1 = html.match(/<meta\s+http-equiv="refresh"\s+content="[^;]+;url=([^"]+)"/i);
console.log('m1', m1 && m1[1]);

const m2 = html.match(/data-desktop-link="([^"?]+)[^"]*"/i);
console.log('m2', m2 && m2[1]);

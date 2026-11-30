(function () {
  "use strict";
  const palette = {
    kick: "#73ffd1", kickDrop: "#60bfff", tom: "#ffba75",
    snare: "#f7e7ff", lead: "#bb91ff", closedHat: "#ffe389",
    openHat: "#70f1ff", bongo: "#ff978c", fill: "#ff87d4",
  };
  window.drawSamplerVisuals = function (ctx, states, beat, width, height, reducedMotion) {
    const time = reducedMotion ? 0 : beat;
    const unit = Math.min(width * .23, height * .23);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.globalCompositeOperation = "screen";
    for (const [key, state] of Object.entries(states)) {
      if (state.intensity < .01) continue;
      ctx.save();
      ctx.globalAlpha = state.intensity * .85;
      ctx.strokeStyle = ctx.fillStyle = palette[key];
      ctx.shadowColor = palette[key];
      ctx.shadowBlur = 12;
      ctx.lineWidth = 1.8;
      const pulse = .5 + .5 * Math.cos(time * Math.PI * 2);
      if (key === "kick" || key === "kickDrop" || key === "tom") {
        const rings = key === "tom" ? 3 : 2;
        for (let ring = 0; ring < rings; ring++) {
          ctx.beginPath();
          const radius = unit * (.25 + ring * .22 + pulse * .16);
          ctx.ellipse(0, 0, radius, radius * (key === "kickDrop" ? .42 : 1), time * .12, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (key === "kick") {
          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, unit * .55);
          glow.addColorStop(0, "#73ffd177");
          glow.addColorStop(1, "#73ffd100");
          ctx.fillStyle = glow;
          ctx.fillRect(-unit, -unit, unit * 2, unit * 2);
        }
      } else if (key === "lead") {
        for (let ribbon = 0; ribbon < 3; ribbon++) {
          ctx.beginPath();
          for (let step = 0; step <= 80; step++) {
            const x = (step / 80 * 2 - 1) * unit * 1.15;
            const y = Math.sin(step * .12 + time * .6 + ribbon * .8) *
              Math.sin(step / 80 * Math.PI) * unit * (.35 + ribbon * .1);
            if (step === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (key === "snare") {
        for (let spoke = 0; spoke < 16; spoke++) {
          const angle = spoke * Math.PI / 8 + time * .08;
          const inner = unit * .67;
          const outer = unit * (.8 + .17 * pulse);
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
          ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
          ctx.stroke();
        }
      } else if (key === "closedHat" || key === "openHat") {
        ctx.rotate((key === "closedHat" ? 1 : -1) * time * .2);
        for (let arc = 0; arc < 8; arc++) {
          const angle = arc * Math.PI / 4;
          ctx.beginPath();
          ctx.arc(0, 0, unit * (key === "closedHat" ? .85 : 1.02), angle, angle + .2 + pulse * .2);
          ctx.stroke();
        }
      } else {
        const count = key === "fill" ? 24 : 10;
        for (let point = 0; point < count; point++) {
          const angle = point / count * Math.PI * 2 + time * (key === "fill" ? .3 : -.25);
          const radius = unit * (.45 + .22 * Math.sin(point * 2.4 + time * .7));
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          ctx.beginPath();
          ctx.arc(x, y, key === "fill" ? 1.7 + point % 3 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  };
})();

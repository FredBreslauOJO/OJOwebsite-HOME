export function createHeroExperience({ container }) {
  container.innerHTML = `
    <div class="ojo-hero-stage" style="position:absolute;inset:0;width:100%;height:100%;overflow:hidden;background:#c6bfb5;">
      <img
        src="./assets/PlaceholderHero.png"
        alt="OJO Hyperbody Hero Reference"
        style="width:100%;height:100%;object-fit:cover;object-position:center center;display:block;user-select:none;-webkit-user-drag:none;"
      />
    </div>
  `;

  return {
    resume() {},
    pause() {},
  };
}
module.exports = async ({ page }) => { await page.wait(1500); console.log('fps', await page.fps()); await page.shot('smoke'); };

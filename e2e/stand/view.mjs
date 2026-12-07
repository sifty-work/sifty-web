export const launchArgs = ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost']

export const contextOptions = (width) => {
  const phone = width < 600
  return { viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone }
}

export const newContext = (browser, width) => browser.newContext(contextOptions(width))

export const screenshotOptions = (width, height) => ({ fullPage: height <= 2400, clip: height > 2400 ? { x: 0, y: 0, width, height: 2400 } : undefined })

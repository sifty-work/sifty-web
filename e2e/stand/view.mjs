export const launchArgs = ['--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost']

export const newContext = (browser, width) => {
  const phone = width < 600
  return browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone })
}

export const screenshotOptions = (width, height) => ({ fullPage: height <= 2400, clip: height > 2400 ? { x: 0, y: 0, width, height: 2400 } : undefined })

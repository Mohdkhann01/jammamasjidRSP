import { fileURLToPath } from 'node:url'
import { fontNames, renderReceipt, renderStatement } from './documents.js'
const fonts = Object.fromEntries(
  Object.entries(fontNames).map(([k, name]) => [
    k,
    fileURLToPath(new URL('../../assets/fonts/' + name + '.ttf', import.meta.url)),
  ])
)
export const makePDF = async (e, base) => Buffer.from(await renderReceipt(fonts, e, base))
export const statementPDF = async (model) => Buffer.from(await renderStatement(fonts, model))

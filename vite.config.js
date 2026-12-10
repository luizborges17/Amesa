import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// O servidor estático do Vite não identifica o tipo exigido pelo Quick Look.
function servePilotUsdz(server, directory) {
  server.middlewares.use('/modelos/carbonara.usdz', async (req, res, next) => {
    if (!['/', ''].includes(req.url?.split('?')[0]) || !['GET', 'HEAD'].includes(req.method)) {
      next()
      return
    }
    try {
      const model = await readFile(resolve(directory, 'modelos/carbonara.usdz'))
      res.setHeader('Content-Type', 'model/vnd.usdz+zip')
      res.setHeader('Content-Length', model.length)
      res.end(req.method === 'HEAD' ? undefined : model)
    } catch (error) {
      next(error)
    }
  })
}

export default defineConfig({
  plugins: [{
    name: 'carbonara-usdz',
    configureServer(server) {
      servePilotUsdz(server, server.config.publicDir)
    },
    configurePreviewServer(server) {
      servePilotUsdz(server, resolve(server.config.root, server.config.build.outDir))
    },
  }],
})

import 'dotenv/config'
import cors from 'cors'
import express from 'express'

const app = express()
const port = Number(process.env.API_PORT ?? 4000)

app.use(cors())
app.use(express.json())

app.get('/health', (_request, response) => {
  response.json({ status: 'ok', service: 'college-finder-api' })
})

app.get('/api/v1', (_request, response) => {
  response.json({ name: 'College Finder Nepal API', version: 'v1' })
})

app.listen(port, () => {
  console.log(`College Finder Nepal API listening on http://localhost:${port}`)
})

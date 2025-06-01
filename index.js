import { program } from 'commander';
import express from 'express';
import axios from 'axios';
import fs from 'fs';
import dotenv from 'dotenv';
import { fileURLToPath, pathToFileURL } from 'url';
import { dirname } from 'path';
dotenv.config();

const app = express();
app.use(express.json());

const API_KEY = process.env.PERPLEXITY_API_KEY;
if (!API_KEY) {
  console.error('Missing PERPLEXITY_API_KEY in .env');
  process.exit(1);
}

const CACHE_FILE = './cache.json';

async function getPerplexityResults(query) {
  try {
    const model = 'sonar-pro';
    const payload = {
      model: model,
      messages: [
        {
          role: 'user',
          content: `Search the web for each "${query}" and return an answer with the following json format (without the comments):
            {
               // ADD YOUR JSON TEMPLATE HERE
              "manual_intervention_frequency": 2, // 1-10 scale: 1=never needs manual fixes, 10=frequent manual intervention
              "breaking_changes_frequency": 1, // 1-10 scale: 1=very stable, 10=frequent breaking changes
              "long_term_stability": 8, // 1-10 scale: 1=unstable over time, 10=rock solid long-term
              "backup_tools_included": 6 // 1-10 scale: 1=no backup tools, 10=comprehensive backup solutions
            }
          `
        }
      ],
      max_tokens: 4000
    };

    const response = await axios.post(
      'https://api.perplexity.ai/chat/completions',
      payload,
      {
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const content = response.data.choices?.[0]?.message?.content || '';
    return content;
  } catch (error) {
    console.error('Perplexity API error:', error.response ? error.response.data : error.message);
    throw error;
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// CLI mode
// if (fileURLToPath(import.meta.url) === process.argv[1]) {
//   program
//     .version('0.0.1')
//     .description('CLI tool to query Perplexity API')
//     .option('-q, --query <string>', 'The query to search for')
//     .parse(process.argv);

//   const options = program.opts();

//   if (options.query) {
//     getPerplexityResults(options.query)
//       .then(results => {
//         console.log(results);
//         process.exit(0);
//       })
//       .catch(error => {
//         console.error('Error:', error.message);
//         process.exit(1);
//       });
//   } else {
//     program.outputHelp();
//     process.exit(1);
//   }
// }

  // Server mode
  app.post('/', async (req, res) => {
    try {
      const query = req.body.query;
      if (!query) {
        return res.status(400).json({ error: 'Missing query parameter in request body' });
      }
      const resultsString = await getPerplexityResults(query);
      // Attempt to parse the result string as JSON
      let results;
      try {
        results = JSON.parse(resultsString);
      } catch (parseError) {
        console.error('Failed to parse Perplexity API response as JSON:', parseError);
        // If parsing fails, send the raw string and a warning
        // If parsing fails, send the raw string directly
        return res.status(200).send(resultsString);
      }
      res.json(results);
    } catch (error) {
      console.error('Perplexity API error:', error.response ? error.response.data : error.message);
      res.status(500).json({
        error: 'Perplexity API request failed',
        details: error.response ? error.response.data : error.message
      });
    }
  });

  app.listen(3000, () => console.log('MCP server on port 3000'));
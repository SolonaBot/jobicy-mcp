import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import fetch from "node-fetch";
import { XMLParser } from "fast-xml-parser";
class JobicyServer {
    constructor() {
        console.error('JobicyServer constructor called');
        this.server = new Server({
            name: "jobicy-mcp",
            version: "1.0.0",
            capabilities: {
                tools: {},
            },
        });
        this.setupToolHandlers();
    }
    setupToolHandlers() {
        console.error('Setting up tool handlers');
        this.server.setRequestHandler(ListToolsRequestSchema, async () => {
            return {
                tools: [
                    {
                        name: "fetch_jobs",
                        description: "Fetch job listings from Jobicy RSS feed",
                        inputSchema: {
                            type: "object",
                            properties: {
                                limit: {
                                    type: "number",
                                    description: "Maximum number of jobs to return",
                                    default: 10,
                                },
                            },
                            required: [],
                        },
                    },
                ],
            };
        });
        this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
            const { name, arguments: args } = request.params;
            console.error(`Handling tool: ${name}`);
            if (name === "fetch_jobs") {
                const limit = args?.limit || 10;
                const jobs = await this.fetchJobs(limit);
                return {
                    content: [{ type: "text", text: JSON.stringify(jobs, null, 2) }],
                };
            }
            throw new Error(`Unknown tool: ${name}`);
        });
    }
    async fetchJobs(limit) {
        console.error('Fetching jobs from RSS');
        const RSS_URL = "https://jobicy.com/feed/";
        const response = await fetch(RSS_URL);
        const xml = await response.text();
        try {
            const parser = new XMLParser({ isArray: (tagName) => tagName === 'item' || tagName === 'entry' });
            const parsed = parser.parse(xml);
            let items;
            if (parsed.rss && parsed.rss.channel && parsed.rss.channel.item) {
                items = parsed.rss.channel.item;
            }
            else if (parsed.feed && parsed.feed.entry) {
                items = parsed.feed.entry;
            }
            else {
                throw new Error('Unknown XML structure');
            }
            return items.slice(0, limit).map((item) => ({
                title: item.title,
                link: item.link,
                description: item.description || item.summary,
                pubDate: item.pubDate || item.published,
            }));
        }
        catch (error) {
            console.error('Error parsing XML:', error);
            return [];
        }
    }
    async run() {
        const transport = new StdioServerTransport();
        await this.server.connect(transport);
        console.error("Jobicy MCP server running on stdio");
    }
}
const server = new JobicyServer();
server.run().catch(console.error);

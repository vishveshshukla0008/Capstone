import "dotenv/config";
import { ChatMistralAI } from "@langchain/mistralai"
import { listFiles, readFiles, updateFiles } from "./tools.js";
import { createAgent } from "langchain";

const model = new ChatMistralAI({
    model: "mistral-medium-latest",
    apiKey: process.env.MISTRALAI_API_KEY,
    "temperature": 0.7,
})

const agent = createAgent({
    model,
    tools: [ listFiles, readFiles, updateFiles ],
})

const response = await agent.invoke({
    messages: [
        {
            role: "user",
            content: "please change the theme in index.css with background color red and text color blue"
        }
    ]
})


console.log(response)
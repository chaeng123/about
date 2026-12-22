---
title: "Health_Navigator"
description: "An MCP server that organizes symptoms, suggests a department and finds nearby clinics in Korea"
number: "02"
status: "Live on Kakao PlayMCP"
stack: "Python · FastMCP · Public data APIs"
permalink: /projects/health-navigator/
next_title: "HF Guide"
next_url: /projects/hf-guide/
links:
  - title: "GitHub repository"
    url: https://github.com/chaeng123/em_agent
---

## Which department should I go to?

In Korea, people who feel unwell often choose a specialist clinic themselves, before anyone has examined them.

## My approach

I built an MCP server with FastMCP that turns a description of symptoms into a structured intake note, suggests possible conditions and a department, and looks up nearby clinics through public data APIs. Its self-care guidance links to the Korea Disease Control and Prevention Agency’s health information portal. I developed it for a Kakao competition and deployed it on PlayMCP.

## Safety

If the symptoms include a warning sign such as reduced consciousness or trouble breathing, the tool points to 119, Korea’s emergency number, or an emergency room before anything else. Every answer says that it is general information and does not replace a diagnosis.

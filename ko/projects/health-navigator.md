---
title: "Health_Navigator"
description: "증상을 정리해 진료과를 안내하고 근처 병원을 찾아 주는 MCP 서버"
number: "02"
status: "카카오 PlayMCP 배포"
stack: "Python · FastMCP · 공공데이터 API"
permalink: /ko/projects/health-navigator/
next_title: "HF Guide"
next_url: /ko/projects/hf-guide/
links:
  - title: "GitHub 저장소"
    url: https://github.com/chaeng123/em_agent
---

## 이 증상이면 어느 과로 가야 할까?

몸이 아플 때는 진찰을 받기도 전에 어느 진료과로 갈지부터 스스로 정해야 할 때가 많습니다.

## 만든 과정

증상을 초진 기록 형식으로 정리하고, 예상 질환과 진료과를 안내한 뒤 근처 병원을 찾아 주는 MCP 서버를 FastMCP로 만들었습니다. 병원 정보는 공공데이터 API에서 가져오고, 자가 처치 안내에는 질병관리청 국가건강정보포털 링크를 붙였습니다. 카카오 공모전에 맞춰 개발해 PlayMCP에 배포했습니다.

## 안전 기준

의식 저하나 호흡곤란 같은 위급 신호가 있으면 예상 질환보다 먼저 119와 응급실 이용을 안내합니다. 모든 답변에 참고용 정보이며 진단을 대신하지 않는다고 밝힙니다.

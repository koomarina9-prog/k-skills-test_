import React from "react";
import { Composition } from "remotion";
import { ICONS } from "./icons";

// 무비랩 애니메이션 아이콘 8종. 3초(90프레임) 루프, 투명 배경.
export const Root = () => (
  <>
    {Object.entries(ICONS).map(([id, Component]) => (
      <Composition key={id} id={id} component={Component} durationInFrames={90} fps={30} width={256} height={256} />
    ))}
  </>
);

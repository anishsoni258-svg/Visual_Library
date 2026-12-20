import React from "react";
import { Composition } from "remotion";
import { NineSplash } from "./NineSplash";

export const Root: React.FC = () => (
  <Composition id="NineSplash" component={NineSplash} durationInFrames={60} fps={30} width={720} height={1600} />
);

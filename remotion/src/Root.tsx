import React from "react";
import { Composition } from "remotion";
import { Video01ProductTour } from "./videos/Video01ProductTour";
import { Video02SpreadsheetTrap } from "./videos/Video02SpreadsheetTrap";
import { Video03VoltageEnvelope } from "./videos/Video03VoltageEnvelope";
import { Video04IeeeBenchmarks } from "./videos/Video04IeeeBenchmarks";
import { Video05DarkKeynote } from "./videos/Video05DarkKeynote";

export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const VIDEO_FPS = 30;
export const VIDEO_FRAMES = 750; // 25.0 seconds exactly

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SubstationDC-01-ProductTour"
        component={Video01ProductTour}
        durationInFrames={VIDEO_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="SubstationDC-02-SpreadsheetTrap"
        component={Video02SpreadsheetTrap}
        durationInFrames={VIDEO_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="SubstationDC-03-VoltageEnvelope"
        component={Video03VoltageEnvelope}
        durationInFrames={VIDEO_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="SubstationDC-04-IeeeBenchmarks"
        component={Video04IeeeBenchmarks}
        durationInFrames={VIDEO_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
      <Composition
        id="SubstationDC-05-DarkKeynote"
        component={Video05DarkKeynote}
        durationInFrames={VIDEO_FRAMES}
        fps={VIDEO_FPS}
        width={VIDEO_WIDTH}
        height={VIDEO_HEIGHT}
      />
    </>
  );
};

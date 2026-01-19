import * as THREE from 'three';

export interface ComponentConfig {
  [key: string]: any;
}

export interface RobotConfig extends ComponentConfig {
  wheelBase: number;
  maxSpeed: number;
  drive?: 'differential' | 'ackermann'; // We will focus on differential
  color?: string | number;
  metallic?: number;
  roughness?: number;
}

export interface ArenaConfig extends ComponentConfig {
  width: number;
  depth: number;
  gridColor?: string | number;
}

export interface LidarConfig extends ComponentConfig {
  rays: number;
  range: number;
  fov?: number; // degrees
  frequency?: number; // Hz
}
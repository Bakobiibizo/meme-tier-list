//! Meme Tier List - Tauri Backend
//!
//! Handles image processing, file I/O, and tier list export functionality.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD as BASE64, Engine};
use image::{DynamicImage, GenericImageView, ImageBuffer, Rgba, RgbaImage};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Cursor;

const MAX_INPUT_BYTES: u64 = 50 * 1024 * 1024;
const MAX_IMAGE_PIXELS: u64 = 40_000_000;
const MAX_SLICES: u32 = 400;
const MAX_PROJECT_BYTES: u64 = 100 * 1024 * 1024;

fn load_image(path: &str) -> Result<DynamicImage, String> {
    let metadata = fs::metadata(path).map_err(|e| format!("Cannot inspect image: {e}"))?;
    if !metadata.is_file() || metadata.len() > MAX_INPUT_BYTES {
        return Err("Image must be a file no larger than 50 MiB".into());
    }
    let reader = image::ImageReader::open(path)
        .map_err(|e| format!("Failed to open image: {e}"))?
        .with_guessed_format()
        .map_err(|e| format!("Failed to identify image: {e}"))?;
    let (width, height) = reader
        .into_dimensions()
        .map_err(|e| format!("Failed to read image dimensions: {e}"))?;
    if width == 0 || height == 0 || u64::from(width) * u64::from(height) > MAX_IMAGE_PIXELS {
        return Err("Image dimensions exceed the 40 megapixel safety limit".into());
    }
    image::open(path).map_err(|e| format!("Failed to decode image: {e}"))
}

/// Card representation matching the frontend types
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Card {
    id: String,
    image_data: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    text_position: Option<TextPosition>,
    #[serde(skip_serializing_if = "Option::is_none")]
    text_style: Option<TextStyle>,
    #[serde(skip_serializing_if = "Option::is_none")]
    drawing_overlay: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct TextPosition {
    x: f64,
    y: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TextStyle {
    font_size: u32,
    color: String,
    font_family: String,
}

/// Tier representation matching the frontend types
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Tier {
    id: String,
    name: String,
    color: String,
    card_ids: Vec<String>,
    order: u32,
}

/// Processes an image file: loads it, crops it to a square, and returns base64 data URL
#[tauri::command]
fn process_image(path: String) -> Result<String, String> {
    // Load the image
    let img = load_image(&path)?;

    // Get dimensions and determine crop region for square
    let (width, height) = img.dimensions();
    let size = width.min(height);
    let x_offset = (width - size) / 2;
    let y_offset = (height - size) / 2;

    // Crop to square from center
    let cropped = img.crop_imm(x_offset, y_offset, size, size);

    // Resize to a standard size for consistency (150x150 for cards)
    let resized = cropped.resize_exact(150, 150, image::imageops::FilterType::Lanczos3);

    // Encode to PNG and then to base64
    let mut buffer = Cursor::new(Vec::new());
    resized
        .write_to(&mut buffer, image::ImageFormat::Png)
        .map_err(|e| format!("Failed to encode image: {}", e))?;

    let base64_data = BASE64.encode(buffer.get_ref());
    Ok(format!("data:image/png;base64,{}", base64_data))
}

/// Slices an image into a grid of smaller images
/// Returns array of base64 data URLs for each cell (row by row, left to right)
#[tauri::command]
fn slice_image(
    path: String,
    rows: u32,
    cols: u32,
    offset_x: Option<f64>,
    offset_y: Option<f64>,
) -> Result<Vec<String>, String> {
    if rows == 0 || cols == 0 || rows.saturating_mul(cols) > MAX_SLICES {
        return Err("Grid must contain between 1 and 400 cards".to_string());
    }

    let img = load_image(&path)?;
    let (width, height) = img.dimensions();

    let ox = offset_x.unwrap_or(0.0);
    let oy = offset_y.unwrap_or(0.0);
    if !ox.is_finite()
        || !oy.is_finite()
        || ox < 0.0
        || oy < 0.0
        || ox >= width as f64
        || oy >= height as f64
    {
        return Err("Offsets must be finite and remain inside the image".into());
    }
    let start_x = ox.round() as u32;
    let start_y = oy.round() as u32;

    // Calculate available area after offset
    let available_width = width.saturating_sub(start_x);
    let available_height = height.saturating_sub(start_y);

    let cell_width = available_width / cols;
    let cell_height = available_height / rows;

    if cell_width == 0 || cell_height == 0 {
        return Err("Image too small for the specified grid".to_string());
    }

    let mut slices = Vec::new();

    for row in 0..rows {
        for col in 0..cols {
            let x = start_x + col * cell_width;
            let y = start_y + row * cell_height;

            // Crop this cell
            let cell = img.crop_imm(x, y, cell_width, cell_height);

            // Make it square by cropping to the smaller dimension
            let (cw, ch) = cell.dimensions();
            let size = cw.min(ch);
            let x_off = (cw - size) / 2;
            let y_off = (ch - size) / 2;
            let square = cell.crop_imm(x_off, y_off, size, size);

            // Resize to standard card size
            let resized = square.resize_exact(150, 150, image::imageops::FilterType::Lanczos3);

            // Encode to base64
            let mut buffer = Cursor::new(Vec::new());
            resized
                .write_to(&mut buffer, image::ImageFormat::Png)
                .map_err(|e| format!("Failed to encode slice: {}", e))?;

            let base64_data = BASE64.encode(buffer.get_ref());
            slices.push(format!("data:image/png;base64,{}", base64_data));
        }
    }

    Ok(slices)
}

/// Gets image dimensions and preview data
#[tauri::command]
fn get_image_preview(path: String) -> Result<(u32, u32, String), String> {
    let img = load_image(&path)?;
    let (width, height) = img.dimensions();

    // Create a smaller preview (max 600px on longest side)
    let max_size = 600u32;
    let scale = if width > height {
        max_size as f32 / width as f32
    } else {
        max_size as f32 / height as f32
    };

    let preview = if scale < 1.0 {
        let new_width = (width as f32 * scale) as u32;
        let new_height = (height as f32 * scale) as u32;
        img.resize(new_width, new_height, image::imageops::FilterType::Triangle)
    } else {
        img
    };

    // Encode to base64
    let mut buffer = Cursor::new(Vec::new());
    preview
        .write_to(&mut buffer, image::ImageFormat::Png)
        .map_err(|e| format!("Failed to encode preview: {}", e))?;

    let base64_data = BASE64.encode(buffer.get_ref());
    let data_url = format!("data:image/png;base64,{}", base64_data);

    Ok((width, height, data_url))
}

/// Saves the tier list state to a file
#[tauri::command]
fn save_tier_list(path: String, data: String) -> Result<(), String> {
    if data.len() as u64 > MAX_PROJECT_BYTES {
        return Err("Project exceeds 100 MiB".into());
    }
    fs::write(&path, &data).map_err(|e| format!("Failed to save tier list: {}", e))
}

/// Loads a tier list state from a file
#[tauri::command]
fn load_tier_list(path: String) -> Result<String, String> {
    let metadata = fs::metadata(&path).map_err(|e| format!("Failed to inspect project: {e}"))?;
    if metadata.len() > MAX_PROJECT_BYTES {
        return Err("Project exceeds 100 MiB".into());
    }
    fs::read_to_string(&path).map_err(|e| format!("Failed to load tier list: {}", e))
}

/// Parses a hex color string to RGBA values
fn parse_hex_color(hex: &str) -> Rgba<u8> {
    let hex = hex.trim_start_matches('#');
    if hex.len() != 6 || !hex.is_ascii() {
        return Rgba([128, 128, 128, 255]);
    }
    let r = u8::from_str_radix(&hex[0..2], 16).unwrap_or(128);
    let g = u8::from_str_radix(&hex[2..4], 16).unwrap_or(128);
    let b = u8::from_str_radix(&hex[4..6], 16).unwrap_or(128);
    Rgba([r, g, b, 255])
}

/// Decodes a base64 data URL to a DynamicImage
fn decode_base64_image(data_url: &str) -> Result<DynamicImage, String> {
    let base64_data = data_url
        .strip_prefix("data:image/png;base64,")
        .or_else(|| data_url.strip_prefix("data:image/jpeg;base64,"))
        .or_else(|| data_url.strip_prefix("data:image/webp;base64,"))
        .ok_or("Invalid data URL format")?;

    let bytes = BASE64
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    image::load_from_memory(&bytes).map_err(|e| format!("Failed to load image from memory: {}", e))
}

/// Exports the tier list as a PNG image
#[tauri::command]
fn export_tier_list_image(
    path: String,
    tiers: Vec<Tier>,
    cards: HashMap<String, Card>,
) -> Result<(), String> {
    const TIER_LABEL_WIDTH: u32 = 100;
    const CARD_SIZE: u32 = 80;
    const CARD_MARGIN: u32 = 4;
    const ROW_HEIGHT: u32 = CARD_SIZE + CARD_MARGIN * 2;
    const MAX_CARDS_PER_ROW: u32 = 12;
    const IMAGE_WIDTH: u32 =
        TIER_LABEL_WIDTH + (CARD_SIZE + CARD_MARGIN) * MAX_CARDS_PER_ROW + CARD_MARGIN;

    // Sort tiers by order
    let mut sorted_tiers = tiers;
    sorted_tiers.sort_by_key(|t| t.order);

    // Calculate total height
    let total_height: u32 = sorted_tiers
        .iter()
        .map(|tier| {
            let cards_in_tier = tier.card_ids.len() as u32;
            let rows = cards_in_tier.div_ceil(MAX_CARDS_PER_ROW).max(1);
            rows * ROW_HEIGHT
        })
        .sum();

    // Create image buffer
    let mut img: RgbaImage = ImageBuffer::from_pixel(
        IMAGE_WIDTH,
        total_height.max(ROW_HEIGHT),
        Rgba([31, 41, 55, 255]),
    );

    let mut y_offset = 0u32;

    for tier in &sorted_tiers {
        let tier_cards: Vec<&Card> = tier
            .card_ids
            .iter()
            .filter_map(|id| cards.get(id))
            .collect();

        let cards_in_tier = tier_cards.len() as u32;
        let rows = cards_in_tier.div_ceil(MAX_CARDS_PER_ROW).max(1);
        let tier_height = rows * ROW_HEIGHT;

        // Draw tier label background
        let tier_color = parse_hex_color(&tier.color);
        for y in y_offset..y_offset + tier_height {
            for x in 0..TIER_LABEL_WIDTH {
                img.put_pixel(x, y, tier_color);
            }
        }

        // Draw tier background (darker gray)
        let bg_color = Rgba([55, 65, 81, 255]);
        for y in y_offset..y_offset + tier_height {
            for x in TIER_LABEL_WIDTH..IMAGE_WIDTH {
                img.put_pixel(x, y, bg_color);
            }
        }

        // Draw cards
        for (index, card) in tier_cards.iter().enumerate() {
            let row = index as u32 / MAX_CARDS_PER_ROW;
            let col = index as u32 % MAX_CARDS_PER_ROW;

            let card_x = TIER_LABEL_WIDTH + CARD_MARGIN + col * (CARD_SIZE + CARD_MARGIN);
            let card_y = y_offset + CARD_MARGIN + row * ROW_HEIGHT;

            // Decode and draw card image
            if let Ok(card_img) = decode_base64_image(&card.image_data) {
                let resized = card_img.resize_exact(
                    CARD_SIZE,
                    CARD_SIZE,
                    image::imageops::FilterType::Lanczos3,
                );

                for (px, py, pixel) in resized.to_rgba8().enumerate_pixels() {
                    let dest_x = card_x + px;
                    let dest_y = card_y + py;
                    if dest_x < IMAGE_WIDTH && dest_y < total_height {
                        // Alpha blend
                        let bg = img.get_pixel(dest_x, dest_y);
                        let alpha = pixel[3] as f32 / 255.0;
                        let blended = Rgba([
                            ((pixel[0] as f32 * alpha + bg[0] as f32 * (1.0 - alpha)) as u8),
                            ((pixel[1] as f32 * alpha + bg[1] as f32 * (1.0 - alpha)) as u8),
                            ((pixel[2] as f32 * alpha + bg[2] as f32 * (1.0 - alpha)) as u8),
                            255,
                        ]);
                        img.put_pixel(dest_x, dest_y, blended);
                    }
                }

                // Draw overlay if present
                if let Some(ref overlay_data) = card.drawing_overlay {
                    if let Ok(overlay_img) = decode_base64_image(overlay_data) {
                        let resized_overlay = overlay_img.resize_exact(
                            CARD_SIZE,
                            CARD_SIZE,
                            image::imageops::FilterType::Lanczos3,
                        );

                        for (px, py, pixel) in resized_overlay.to_rgba8().enumerate_pixels() {
                            if pixel[3] > 0 {
                                let dest_x = card_x + px;
                                let dest_y = card_y + py;
                                if dest_x < IMAGE_WIDTH && dest_y < total_height {
                                    let bg = img.get_pixel(dest_x, dest_y);
                                    let alpha = pixel[3] as f32 / 255.0;
                                    let blended = Rgba([
                                        ((pixel[0] as f32 * alpha + bg[0] as f32 * (1.0 - alpha))
                                            as u8),
                                        ((pixel[1] as f32 * alpha + bg[1] as f32 * (1.0 - alpha))
                                            as u8),
                                        ((pixel[2] as f32 * alpha + bg[2] as f32 * (1.0 - alpha))
                                            as u8),
                                        255,
                                    ]);
                                    img.put_pixel(dest_x, dest_y, blended);
                                }
                            }
                        }
                    }
                }
            }
        }

        y_offset += tier_height;
    }

    // Save the image
    img.save(&path)
        .map_err(|e| format!("Failed to save exported image: {}", e))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            process_image,
            slice_image,
            get_image_preview,
            save_tier_list,
            load_tier_list,
            export_tier_list_image,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn malformed_colors_are_safe() {
        assert_eq!(parse_hex_color("x"), Rgba([128, 128, 128, 255]));
        assert_eq!(parse_hex_color("#ff0080"), Rgba([255, 0, 128, 255]));
    }
    #[test]
    fn rejects_oversized_slice_grids() {
        assert!(slice_image("missing".into(), 21, 20, None, None).is_err());
    }
    #[test]
    fn invalid_data_urls_are_rejected() {
        assert!(decode_base64_image("file:///tmp/image.png").is_err());
    }
}

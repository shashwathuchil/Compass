import WidgetKit
import SwiftUI

/**
 * iOS Widget Extension for Compass.
 * Provides small, medium, and large widget families.
 */

// MARK: - Widget Data

struct CompassWidgetData {
    let heading: Double
    let direction: String
    let lastUpdated: Date
    let sensorAvailable: Bool
    let permissionsGranted: Bool

    static let placeholder = CompassWidgetData(
        heading: 0,
        direction: "N",
        lastUpdated: Date(),
        sensorAvailable: true,
        permissionsGranted: true
    )

    static func fromUserDefaults() -> CompassWidgetData {
        let defaults = UserDefaults(suiteName: "group.com.compasspro.app.widget")
        let heading = defaults?.double(forKey: "heading") ?? 0
        let direction = defaults?.string(forKey: "direction") ?? "N"
        let lastUpdatedMs = defaults?.double(forKey: "lastUpdated") ?? 0
        let sensorAvailable = defaults?.bool(forKey: "sensorAvailable") ?? false
        let permissionsGranted = defaults?.bool(forKey: "permissionsGranted") ?? false

        let lastUpdated = lastUpdatedMs > 0 ? Date(timeIntervalSince1970: lastUpdatedMs / 1000) : Date()

        return CompassWidgetData(
            heading: heading,
            direction: direction,
            lastUpdated: lastUpdated,
            sensorAvailable: sensorAvailable,
            permissionsGranted: permissionsGranted
        )
    }
}

// MARK: - Timeline Entry

struct CompassEntry: TimelineEntry {
    let date: Date
    let data: CompassWidgetData
}

// MARK: - Timeline Provider

struct CompassTimelineProvider: TimelineProvider {
    func placeholder(in context: Context) -> CompassEntry {
        CompassEntry(date: Date(), data: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (CompassEntry) -> Void) {
        let data = CompassWidgetData.fromUserDefaults()
        completion(CompassEntry(date: Date(), data: data))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<CompassEntry>) -> Void) {
        let data = CompassWidgetData.fromUserDefaults()
        let entry = CompassEntry(date: Date(), data: data)

        // Refresh every 30 minutes
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: Date())!
        let timeline = Timeline(entries: [entry], policy: .after(nextUpdate))
        completion(timeline)
    }
}

// MARK: - Widget Views

struct CompassWidgetSmallView: View {
    let entry: CompassEntry

    var body: some View {
        VStack(spacing: 4) {
            Text("\(Int(entry.data.heading))°")
                .font(.system(size: 32, weight: .light, design: .rounded))
                .foregroundColor(.white)

            Text(entry.data.direction)
                .font(.system(size: 16, weight: .bold))
                .foregroundColor(Color(red: 0.39, green: 0.78, blue: 1.0))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(red: 0.04, green: 0.04, blue: 0.06))
    }
}

struct CompassWidgetMediumView: View {
    let entry: CompassEntry

    var body: some View {
        VStack(spacing: 6) {
            Text("\(Int(entry.data.heading))°")
                .font(.system(size: 38, weight: .light, design: .rounded))
                .foregroundColor(.white)

            Text(entry.data.direction)
                .font(.system(size: 18, weight: .bold))
                .foregroundColor(Color(red: 0.39, green: 0.78, blue: 1.0))

            if !entry.data.sensorAvailable {
                Text("Sensor unavailable")
                    .font(.caption2)
                    .foregroundColor(.orange)
            }

            Text(entry.data.lastUpdated, style: .relative)
                .font(.caption2)
                .foregroundColor(.white.opacity(0.5))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(red: 0.04, green: 0.04, blue: 0.06))
    }
}

struct CompassWidgetLargeView: View {
    let entry: CompassEntry

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: "location.north.fill")
                .font(.system(size: 32))
                .foregroundColor(Color(red: 0.39, green: 0.78, blue: 1.0))
                .rotationEffect(.degrees(-entry.data.heading))

            Text("\(Int(entry.data.heading))°")
                .font(.system(size: 48, weight: .thin, design: .rounded))
                .foregroundColor(.white)

            Text(fullDirectionName(entry.data.direction))
                .font(.system(size: 20, weight: .semibold))
                .foregroundColor(Color(red: 0.39, green: 0.78, blue: 1.0))

            Divider()
                .background(Color.white.opacity(0.1))
                .frame(width: 60)

            if !entry.data.sensorAvailable || !entry.data.permissionsGranted {
                Text("Open app to enable sensor")
                    .font(.caption)
                    .foregroundColor(.orange)
            } else {
                Text("Sensor: Active")
                    .font(.caption)
                    .foregroundColor(.green.opacity(0.7))
            }

            Text(entry.data.lastUpdated, style: .relative)
                .font(.caption2)
                .foregroundColor(.white.opacity(0.4))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(red: 0.04, green: 0.04, blue: 0.06))
    }

    func fullDirectionName(_ short: String) -> String {
        switch short {
        case "N": return "North"
        case "NE": return "Northeast"
        case "E": return "East"
        case "SE": return "Southeast"
        case "S": return "South"
        case "SW": return "Southwest"
        case "W": return "West"
        case "NW": return "Northwest"
        default: return short
        }
    }
}

// MARK: - Widget Configuration

struct CompassWidget: Widget {
    let kind: String = "CompassWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: CompassTimelineProvider()) { entry in
            CompassWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Compass")
        .description("Shows your current compass heading and direction.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct CompassWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    let entry: CompassEntry

    var body: some View {
        switch family {
        case .systemSmall:
            CompassWidgetSmallView(entry: entry)
        case .systemMedium:
            CompassWidgetMediumView(entry: entry)
        case .systemLarge:
            CompassWidgetLargeView(entry: entry)
        default:
            CompassWidgetMediumView(entry: entry)
        }
    }
}

// MARK: - Widget Bundle

@main
struct CompassWidgetBundle: WidgetBundle {
    var body: some Widget {
        CompassWidget()
    }
}

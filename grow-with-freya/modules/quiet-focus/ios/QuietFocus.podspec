Pod::Spec.new do |s|
  s.name           = 'QuietFocus'
  s.version        = '1.0.0'
  s.summary        = 'Keeps the iPad focus search away from the app until the keyboard is used'
  s.description    = 'Offers the keyboard focus system nothing until Tab or an arrow key is pressed'
  s.license        = { :type => 'Proprietary' }
  s.author         = 'CoLearn'
  s.homepage       = 'https://earlyroots.co.uk'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'GameController'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end

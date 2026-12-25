from pathlib import Path
import random,csv
rand=random.Random(108)
with (Path(__file__).resolve().parents[1] / 'examples' / 'support.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['ticket_id','reported_topic','failed_logins','connection_drops','resolved_by','queue','channel'])
 for i in range(750):
  k=rand.randrange(3)
  channel=rand.choice(['Portal','Phone','Chat'])
  noisy=channel=='Chat'
  topic=k if rand.random() < (.35 if noisy else .75) else rand.randrange(3)
  owner=k if rand.random()<.95 else rand.randrange(3)
  w.writerow([f'T{i+1:04}', ['Payment issue','Sign in','Wi-Fi'][topic],
    max(0,round(rand.gauss(4 if k==1 else 2,2.4 if noisy else 1.5))),
    max(0,round(rand.gauss(4 if k==2 else 2,2.5 if noisy else 1.6))),
    ['Accounts','Identity','Network'][owner],['Billing','Access','Connectivity'][k],channel])
